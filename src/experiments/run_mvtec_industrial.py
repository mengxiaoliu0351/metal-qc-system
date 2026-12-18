"""Frozen MVTec re-split and 1% deployment scenario."""
import argparse
import csv
import hashlib
import json
import math
import statistics
import time
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from PIL import Image
from threadpoolctl import threadpool_limits

from experiments.optimize_perception import NAMES, pipeline
from perception.feature_backends import OptimizedPerception, cosine_anomalies, export_binary, representative_bank
from perception.winclip_patch import WinCLIPPatch


ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'results/experiments/mvtec_industrial_20261217'
PRODUCTS = ('metal_nut', 'screw', 'grid')
INITIAL_COUNTS = {'metal_nut': (242, 93), 'screw': (361, 119), 'grid': (285, 57)}
SEED = 'metalqc-mvtec-industrial-20261217-v1'
SOURCE_FILES = (Path(__file__).resolve().relative_to(ROOT), Path('src/experiments/optimize_perception.py'),
                Path('src/perception/winclip_patch.py'), Path('src/perception/feature_backends.py'),
                Path('weights/CLIP-ViT-B-16-open_clip_model.safetensors'))
MODES = ('normal_memory', 'global_binary')


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def rank(value):
    return hashlib.sha256(f'{SEED}:{value}'.encode()).hexdigest()


def load(filename):
    return json.loads((OUT / filename).read_text(encoding='utf-8'))


def save(filename, data):
    dest = OUT / filename
    dest.parent.mkdir(parents=True, exist_ok=True)
    temp = dest.with_suffix('.tmp')
    temp.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + '\n', encoding='utf-8')
    temp.replace(dest)


def check_hashes(items):
    for name, expected in items.items():
        if digest(ROOT / name) != expected:
            raise ValueError(f'Frozen input changed: {name}')


def prepare():
    if (OUT / 'protocol.json').exists():
        raise RuntimeError('Split already frozen')
    samples = []
    seen = set()
    for product in PRODUCTS:
        strata = defaultdict(list)
        base = ROOT / 'data/mvtec' / product
        for path in sorted(base.glob('train/*/*.png')) + sorted(base.glob('test/*/*.png')):
            label = path.parent.name
            with Image.open(path) as image:
                rgb = image.convert('RGB')
                pixel_hash = hashlib.sha256(str(rgb.size).encode() + rgb.tobytes()).hexdigest()
            if pixel_hash in seen:
                raise ValueError(f'Duplicate image requires grouped split: {path}')
            seen.add(pixel_hash)
            strata[label].append({'product': product, 'label': label, 'truth': int(label != 'good'),
                                  'path': path.relative_to(ROOT).as_posix(), 'pixel_hash': pixel_hash,
                                  'sha256': digest(path)})
        for rows in strata.values():
            rows.sort(key=lambda row: rank(row['pixel_hash']))
        normals = strata.pop('good')
        assert (len(normals), sum(len(rows) for rows in strata.values())) == INITIAL_COUNTS[product]
        examples = []
        quota, spare = divmod(30, len(strata))
        for index, (label, rows) in enumerate(sorted(strata.items())):
            n = quota + int(index < spare)
            n_calibrate = min(max(2, round(0.30 * (len(rows) - n))), len(rows) - n - 2)
            assert n_calibrate >= 2 and len(rows) - n - n_calibrate >= 2, label
            examples.extend(rows[:n])
            samples.extend({**row, 'role': 'calibration'} for row in rows[n:n + n_calibrate])
            samples.extend({**row, 'role': 'fit'} for row in rows[n + n_calibrate:])
        examples.sort(key=lambda row: rank('main:' + row['pixel_hash']))
        samples.extend({**row, 'role': 'test'} for row in [*normals[:99], *examples])
        samples.extend({**row, 'role': 'calibration'} for row in normals[99:139])
        samples.extend({**row, 'role': 'bank'} for row in normals[139:219])
        samples.extend({**row, 'role': 'fit'} for row in normals[219:])
    assert len(samples) == len(seen) == 1157
    counts = dict(Counter((s['product'], s['role'], s['truth']) for s in samples))
    for p in PRODUCTS:
        assert (counts[p, 'test', 0], counts[p, 'test', 1]) == (99, 30)
    doc = {'version': SEED, 'time_utc': datetime.now(timezone.utc).isoformat(), 'samples': samples,
           'code_and_weights': {p.as_posix(): digest(ROOT / p) for p in SOURCE_FILES},
           'dataset': 'MVTec AD 1; secondary split pooling official train and test, image-level only',
           'selection': 'Rank RGB SHA256 with fixed seed. Per product reserve 99 normals and 30 defects, stratified by annotated defect type. Split remaining cases into bank, fit and calibration. All reserved cases evaluated together after model bundle freeze.',
           'candidates': MODES, 'threshold_objective': 'calibration balanced accuracy, then recall, then lower FPR; choose simpler memory on equal candidate metrics',
           'latency': 'Sequential local CPU, four torch/BLAS threads. Decoding, CLIP, heatmap and binary decision. Warm-up, network, cloud, human, and result write excluded.'}
    save('protocol.json', doc)
    print('Frozen split', counts, flush=True)


def open_image(row, verify=True):
    path = ROOT / row['path']
    if verify and digest(path) != row['sha256']:
        raise ValueError(f'Frozen sample changed: {path}')
    with Image.open(path) as image:
        return image.convert('RGB')


def extract(detector, rows):
    globals_out, patches_out = [], []
    for start in range(0, len(rows), 8):
        batch = [open_image(row) for row in rows[start:start + 8]]
        patches, vectors = detector.extract_batch(batch)
        globals_out.append(vectors)
        patches_out.append(patches)
    return np.concatenate(patches_out), np.concatenate(globals_out)


def errors(labels, predictions):
    return {key: int(np.sum((labels == truth) & (predictions == decision))) for key, truth, decision in
            (('tn', 0, 0), ('fp', 0, 1), ('fn', 1, 0), ('tp', 1, 1))}


def threshold(labels, scores):
    distinct = np.unique(scores.astype(np.float64))
    trials = np.r_[np.nextafter(distinct[0], -np.inf), (distinct[1:] + distinct[:-1]) / 2,
                   np.nextafter(distinct[-1], np.inf)]
    options = []
    for candidate in trials:
        conf = errors(labels, scores.astype(np.float64) >= candidate)
        tpr = conf['tp'] / (conf['tp'] + conf['fn'])
        fpr = conf['fp'] / (conf['fp'] + conf['tn'])
        options.append(((float((1 - fpr + tpr) / 2), float(tpr), float(-fpr)), float(candidate), conf))
    return max(options, key=lambda value: value[0])


def fit(detector, protocol):
    if (OUT / 'frozen.json').exists():
        raise RuntimeError('Version already frozen')
    check_hashes(protocol['code_and_weights'])
    artifacts = []
    for product in PRODUCTS:
        rows = [r for r in protocol['samples'] if r['product'] == product and r['role'] in ('fit', 'bank', 'calibration')]
        assert len(rows) == INITIAL_COUNTS[product][0] + INITIAL_COUNTS[product][1] - 129
        parts, vectors = extract(detector, rows)
        is_bank = np.array([r['role'] == 'bank' for r in rows])
        calibration = np.array([r['role'] == 'calibration' for r in rows])
        labels = np.array([r['truth'] for r in rows])
        rng = np.random.default_rng(20261217)
        normal_patches = np.concatenate([p[rng.choice(len(p), 48, replace=False)] for p in parts[is_bank]])
        bank = representative_bank(normal_patches, size=1024, seed=20261217)
        clf = pipeline(.1).fit(vectors[~calibration], labels[~calibration])
        scores = {'normal_memory': np.asarray([cosine_anomalies(p, bank).max() for p in parts[calibration]]),
                  'global_binary': clf.predict_proba(vectors[calibration])[:, 1]}
        evaluated = {k: threshold(labels[calibration], scores[k]) for k in MODES}
        mode = max(MODES, key=lambda name: evaluated[name][0])
        score_threshold = evaluated[mode][1]
        model_files = ['bank.npy', 'model.npz', 'model.json']
        dest = OUT / product
        dest.mkdir(parents=True, exist_ok=True)
        np.save(dest / model_files[0], bank)
        np.savez_compressed(dest / model_files[1], **export_binary(clf, 'global'))
        save(f'{product}/model.json', {'product': product, 'mode': mode, 'arrays': 'model.npz',
                                      'name': NAMES.get(mode, 'CLIP patch normal memory'), 'threshold': score_threshold,
                                      'calibration_candidates': evaluated})
        artifacts.extend(dest / f for f in model_files)
        print(product, 'fitted and calibrated', Counter(r['role'] for r in rows), mode, flush=True)
    save('frozen.json', {'protocol_sha256': digest(OUT / 'protocol.json'),
                         'artifact_hashes': {p.relative_to(ROOT).as_posix(): digest(p) for p in artifacts},
                         'time_utc': datetime.now(timezone.utc).isoformat()})


def infer(detector, model, row):
    image = open_image(row, verify=False)
    result = model.apply(detector, image, detector.detect(image))
    score = float(result['score'])
    assert math.isfinite(score)
    return score, int(score >= model.metadata['threshold'])


def evaluate(detector, protocol):
    receipt = load('frozen.json')
    assert digest(OUT / 'protocol.json') == receipt['protocol_sha256']
    check_hashes(protocol['code_and_weights'] | receipt['artifact_hashes'])
    for product in PRODUCTS:
        detector.bank = np.load(OUT / product / 'bank.npy', allow_pickle=False)
        detector.bank_info = {'n_images': 80, 'n_feats': len(detector.bank)}
        model = OptimizedPerception(OUT / product / 'model.json')
        warm = next(row for row in protocol['samples'] if row['product'] == product and row['role'] == 'bank')
        for _ in range(3):
            infer(detector, model, warm)
        targets = sorted((row for row in protocol['samples'] if row['product'] == product and row['role'] == 'test'),
                         key=lambda row: rank('order:' + row['pixel_hash']))
        for index, row in enumerate(targets, 1):
            filename = f'cases/{row["pixel_hash"]}.json'
            if (OUT / filename).exists():
                stored = load(filename)
                assert {k: stored[k] for k in row} == row
                continue
            if digest(ROOT / row['path']) != row['sha256']:
                raise ValueError(f'Frozen sample changed: {row["path"]}')
            started = time.perf_counter()
            score, decision = infer(detector, model, row)
            elapsed = time.perf_counter() - started
            save(filename, {**row, 'score': score, 'prediction': decision, 'seconds': elapsed, 'mode': model.metadata['mode']})
            if index % 30 == 0 or index == len(targets):
                print(product, 'evaluated', index, '/', len(targets), flush=True)
    check_hashes(protocol['code_and_weights'] | receipt['artifact_hashes'])
    summarize(protocol, receipt)


def wilson(hits, n):
    z = statistics.NormalDist().inv_cdf(.975)
    fraction = hits / n
    center = fraction + z * z / (2 * n)
    width = z * math.sqrt((fraction * (1 - fraction) + z * z / (4 * n)) / n)
    divisor = 1 + z * z / n
    return [max(0.0, (center - width) / divisor), min(1.0, (center + width) / divisor)]


def summarize(protocol, receipt):
    targets = {s['pixel_hash']: s for s in protocol['samples'] if s['role'] == 'test'}
    rows = [load(f'cases/{key}.json') for key in targets]
    assert len(rows) == len({r['pixel_hash'] for r in rows}) == 387
    assert len(list((OUT / 'cases').glob('*.json'))) == 387
    for row in rows:
        assert targets[row['pixel_hash']] == {key: row[key] for key in targets[row['pixel_hash']]}
        assert row['prediction'] == int(row['score'] >= load(f'{row["product"]}/model.json')['threshold'])

    def result(panel):
        conf = errors(np.array([r['truth'] for r in panel]), np.array([r['prediction'] for r in panel]))
        normal, defect = conf['tn'] + conf['fp'], conf['tp'] + conf['fn']
        fpr, recall = conf['fp'] / normal, conf['tp'] / defect
        return {'n': len(panel), 'normal': normal, 'defect': defect, **conf,
                'accuracy': (conf['tp'] + conf['tn']) / len(panel), 'false_positive_rate': fpr,
                'recall': recall, 'recall_wilson_95': wilson(conf['tp'], defect),
                'seconds_median': statistics.median(r['seconds'] for r in panel),
                'modes': sorted({r['mode'] for r in panel}),
                'scenario_per_1000_at_one_percent': {'false_alarms': 990 * fpr, 'missed_defects': 10 * (1 - recall)}}

    output = {p: result([r for r in rows if r['product'] == p]) for p in PRODUCTS}
    output['all'] = result(rows)
    save('report.json', {'scope': 'Local known-product binary quality decision with rebuilt bank / model; no cloud or human results.',
                         'evaluation': 'All 387 held-out images. Pooled metrics use the raw predictions, and pooled timing is the median of all 387 observations.',
                         'recall_interval': 'Wilson 95% binomial interval at image level; combined count is pooled for equal product quotas.',
                         'scenario_assumptions': 'Fixed decision thresholds and class-conditional rates; equal mix across products in pooled scenario. This is a calculation, not a factory trial.',
                         'model_frozen_before_inference': receipt, 'groups': output})
    with (OUT / 'per_image.csv').open('w', encoding='utf-8-sig', newline='') as file:
        writer = csv.DictWriter(file, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(json.dumps(output, indent=2), flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=('prepare', 'fit', 'evaluate'))
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    OUT = args.output.resolve()
    experiment_root = ROOT / 'results/experiments'
    if OUT.parent != experiment_root.resolve() or OUT.name == 'mvtec_industrial_20261217':
        parser.error('Choose a new direct child of results/experiments for the reproduction')
    action = args.action
    if action == 'prepare':
        prepare()
    else:
        import torch

        torch.set_num_threads(4)
        with threadpool_limits(limits=4):
            protocol = load('protocol.json')
            detector = WinCLIPPatch(device='cpu')
            (fit if action == 'fit' else evaluate)(detector, protocol)

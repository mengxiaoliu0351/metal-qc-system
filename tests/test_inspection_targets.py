from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from products.families import write
from web.family_inspection import inspection_targets
from review.batches import BatchService


class InspectionTargetTests(unittest.TestCase):
    def test_screw_views_collapse_to_one_user_choice_but_keep_internal_recipes(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);write(root/'product_families/screw/operational_router.json',{'directory':'experiments/router'})
            write(root/'experiments/router/report.json',{'operational_routing_ready':True})
            raw=[{'key':key,'name':key} for key in ('metal_nut','screw','grid','product_a269405b7b9a')]
            for name in ("router.json", "router.npz", "protocol.json"):
                (root / "experiments/router" / name).write_bytes(b"fixture")
            bank = root / "perception/banks/test.npy"
            bank.parent.mkdir(parents=True)
            bank.write_bytes(b"fixture")
            for config in raw:
                config["bank"] = bank.name
            with patch("config.PERCEPTION_WEIGHTS", str(bank)):
                targets=inspection_targets(raw,root)
            self.assertEqual([x['key'] for x in targets],['metal_nut','screw','grid']);self.assertEqual(len(raw),4)
            screw=next(x for x in targets if x['key']=='screw');self.assertEqual(screw['name'],'螺丝');self.assertEqual(screw['mode'],'family');self.assertEqual(screw['batch_key'],'family:screw');self.assertTrue(screw['ready'])

    def test_metadata_alone_does_not_enable_inspection(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            product = dict(key="grid", name="grid", threshold=.3, bank="grid.npy", perception_artifact="grid.json")
            weight = root / "weights"
            with patch("config.PERCEPTION_WEIGHTS", str(weight)):
                def target():
                    return inspection_targets([product], root)[0]
                self.assertFalse(target()["ready"])
                self.assertIn("CLIP 权重", target()["missing"])
                weight.write_bytes(b"fixture")
                bank = root / "perception/banks/grid.npy"
                bank.parent.mkdir(parents=True)
                bank.write_bytes(b"fixture")
                meta = root / "perception/optimized/grid.json"
                write(meta, dict(product="grid", threshold=.3, arrays="grid.npz"))
                self.assertFalse(target()["ready"])
                meta.with_suffix(".npz").write_bytes(b"fixture")
                self.assertTrue(target()["ready"])
                product["threshold"] = .4
                self.assertFalse(target()["ready"])

    def test_missing_or_escaped_router_never_falls_back_to_fixed_screw_recipe(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);raw=[{'key':'screw','name':'fixed'}]
            self.assertFalse(inspection_targets(raw,root)[0]['ready'])
            write(root/'product_families/screw/operational_router.json',{'directory':'../outside'})
            self.assertFalse(inspection_targets(raw,root)[0]['ready'])

    def test_mixed_family_quality_evaluation_is_rejected_before_creating_batch(self):
        with tempfile.TemporaryDirectory() as directory:
            service=BatchService(directory,lambda _:self.fail('Must reject before recipe lookup'),lambda *_:None,lambda _:None)
            try:
                with self.assertRaisesRegex(ValueError,'具体检测配置'):service.create('family:screw','evaluation')
                self.assertEqual(list((Path(directory)/'batches').glob('*/state.json')),[])
            finally:service.executor.shutdown(wait=True)

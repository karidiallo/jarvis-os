import runpy
import unittest
from pathlib import Path
from unittest.mock import Mock

module = runpy.run_path(str(Path(__file__).with_name("release.py")))
promote, healthy = module["promote"], module["healthy"]


class ReleaseTests(unittest.TestCase):
    def test_mounts(self):
        check = module["check_mounts"]
        check([], [])
        check(["/knowledge"], ["compose.knowledge.yaml"])
        self.assertRaises(RuntimeError, check, ["/knowledge"], [])
        self.assertRaises(RuntimeError, check, ["/custom"], [])

    def test_api(self):
        def read(url, origin=None):
            if not origin:
                return 200, {}, b'{"ok":true}'
            if origin == "ui":
                return 204, {"Access-Control-Allow-Origin": "ui",
                             "Access-Control-Allow-Credentials": "true"}, b""
            return 403, {}, b""
        self.assertTrue(healthy("api", "ui", read))
        self.assertFalse(healthy("api", "other", read))
        self.assertFalse(healthy("api", "ui", lambda *args: (503, {}, b"")))

    def test_transitions(self):
        for checks, expected in [([False], []), ([True, True], ["new"]),
                                 ([True, False, True], ["new", "old"]),
                                 ([True, False, False], ["new", "old"])]:
            calls = []
            def run():
                promote("new", "old", calls.append, Mock(side_effect=checks))
            if len(expected) == 1:
                run()
            else:
                self.assertRaises(RuntimeError, run)
            self.assertEqual(calls, expected)


if __name__ == "__main__":
    unittest.main()

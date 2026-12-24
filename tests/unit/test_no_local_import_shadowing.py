"""Regression 3.8.53: a local import inside a function made the module-level name unbound earlier in the
same function (UnboundLocalError: Store), so the integration did not start. Guard all integration modules."""
import ast
import pathlib

PKG = pathlib.Path(__file__).resolve().parents[2] / "custom_components" / "weather_station_premium"


def _offenders(tree):
    for fn in ast.walk(tree):
        if not isinstance(fn, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        imported = {}
        for node in ast.walk(fn):
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                for a in node.names:
                    name = (a.asname or a.name).split(".")[0]
                    imported[name] = min(imported.get(name, node.lineno), node.lineno)
        for node in ast.walk(fn):
            if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load) and node.id in imported and node.lineno < imported[node.id]:
                yield f"{fn.name}:{node.lineno} uses {node.id} before local import at {imported[node.id]}"


def test_no_name_used_before_its_local_import():
    bad = []
    for path in sorted(PKG.glob("*.py")):
        bad += [f"{path.name}:{x}" for x in _offenders(ast.parse(path.read_text(encoding="utf-8")))]
    assert bad == []

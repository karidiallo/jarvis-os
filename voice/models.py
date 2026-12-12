"""Fetch the four tested models into an external directory. Retain all model cards."""
import hashlib
import pathlib
import tarfile
import urllib.request

voices = {
    'en-us-libritts-high': '328e3e9cb573a43a6c5e1aeca386e971232bdb1418a74d4674cf726c973a0ea8',
    'pl-mls_6892-low': '5361fcf586b1285025a2ccb8b7500e07c9d66fa8126ef518709c0055c4c0d6f4',
    'es-mls_10246-low': 'ff1fe3fc2ab91e32acd4fa8cb92048e3cff0e20079b9d81324f01cd2dea50598',
    'fr-siwis-low': 'd3db8d47053e9b4108e1c1d29d5ea2b5b1a152183616c3134c222110ccde20f2',
}
if pathlib.Path(__file__).resolve().parents[1] in (pathlib.Path.cwd(),*pathlib.Path.cwd().parents):
    raise SystemExit('Run outside the repository')
for name, digest in voices.items():
    archive = pathlib.Path(name+'.tar.gz')
    if not archive.exists():
        urllib.request.urlretrieve('https://github.com/rhasspy/piper/releases/download/v0.0.2/voice-'+archive.name,archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest()!=digest:
        raise ValueError(name)
    with tarfile.open(archive) as tar:
        for member in [name+'.onnx',name+'.onnx.json','MODEL_CARD']:
            dest=pathlib.Path(name+'.MODEL_CARD' if member=='MODEL_CARD' else member)
            data=tar.extractfile(member).read()
            if dest.exists() and dest.read_bytes()!=data:
                raise FileExistsError(dest)
            dest.write_bytes(data)

from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
out = root / 'dist' / 'FillMyData.zip'
source = root / 'extension'
out.parent.mkdir(exist_ok=True)

with TemporaryDirectory(dir=out.parent) as staging:
    package = Path(staging) / out.name
    with ZipFile(package, 'w', ZIP_DEFLATED) as archive:
        for file in sorted(source.rglob('*')):
            relative = file.relative_to(source)
            if file.is_file() and not any(part.startswith('.') for part in relative.parts):
                archive.write(file, relative.as_posix())
    package.replace(out)

print(out)

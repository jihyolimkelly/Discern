import os
import shutil
import tempfile
import urllib.request
from pathlib import Path


def resolve_model(local_path: Path, url_env: str) -> Path:
    local_path = Path(local_path)

    if local_path.is_file():
        return local_path

    url = os.environ.get(url_env)

    if not url:
        raise FileNotFoundError(
            f"Model not found: {local_path}. Set {url_env}."
        )

    cache_dir = Path("/tmp/discern_models")
    cache_dir.mkdir(parents=True, exist_ok=True)

    target = cache_dir / local_path.name

    if target.is_file() and target.stat().st_size > 0:
        return target

    headers = {}
    token = os.environ.get("BLOB_READ_WRITE_TOKEN")

    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = urllib.request.Request(url, headers=headers)

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            dir=cache_dir, delete=False
        ) as temp:
            temp_path = Path(temp.name)

            with urllib.request.urlopen(
                request, timeout=120
            ) as response:
                shutil.copyfileobj(response, temp)

        if temp_path.stat().st_size == 0:
            raise RuntimeError("Downloaded model is empty.")

        temp_path.replace(target)

    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink()

    return target

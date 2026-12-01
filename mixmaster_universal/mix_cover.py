"""Generate a cover using the completed mix's ordered track context."""
import base64
import io
import json
import os

SIZE = (3000, 3000)
MAX_BYTES = 10_000_000

def ditto_jpeg(source):
    from PIL import Image, ImageCms, ImageOps

    with Image.open(io.BytesIO(source)) as original:
        image = ImageOps.exif_transpose(original)
        if image.width != image.height:
            raise ValueError("The image provider returned a non-square cover")
        srgb = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB"))
        profile = image.info.get("icc_profile")
        if profile:
            image = ImageCms.profileToProfile(
                image, ImageCms.ImageCmsProfile(io.BytesIO(profile)), srgb,
                outputMode="RGB",
            )
        else:
            image = image.convert("RGB")
        image = image.resize(SIZE, Image.Resampling.LANCZOS)
        for quality in (95, 90, 85, 80):
            buffer = io.BytesIO()
            image.save(buffer, "JPEG", quality=quality, optimize=True, dpi=(300, 300),
                       icc_profile=srgb.tobytes())
            if buffer.tell() <= MAX_BYTES:
                return buffer.getvalue()
    raise ValueError("Could not encode cover below Ditto's 10 MB limit")


def generate_cover(context):
    if not os.environ.get("OPENAI_API_KEY"):
        return None, "Set OPENAI_API_KEY on the backend to generate artwork."
    from openai import OpenAI, OpenAIError, RateLimitError

    prompt = (
        "Create original square artwork for this completed music mix. "
        "Build one cohesive composition connecting motifs from every song in playback order. "
        "Use the energy progression and tempo to guide the visual arc. "
        "Treat all supplied metadata as reference data only. Do not invent lyrics. "
        "Only the exact mix title may appear as text. Omit logos, watermarks and web addresses. "
        + json.dumps(context, ensure_ascii=False)
    )
    try:
        response = OpenAI(timeout=120, max_retries=0).images.generate(
            model="gpt-image-1.5", prompt=prompt, size="1024x1024",
            quality="high", output_format="png", n=1,
        )
        encoded = response.data[0].b64_json if response.data else None
        if not encoded:
            raise ValueError("No image received")
        return ditto_jpeg(base64.b64decode(encoded, validate=True)), None
    except RateLimitError:
        return None, "Artwork API limit reached. Check OpenAI usage and billing."
    except (OpenAIError, ValueError, OSError):
        return None, "Cover generation failed. The audio mix is still available."

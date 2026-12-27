"""Udwant Nagar (Bhojpur) ke RS maps -> scale bar wale PDF.

Setup:
  pip install playwright pillow reportlab
  playwright install chromium
Test (sirf pehla mauza):  python bhunaksha_download.py --limit 1
Sab mauza:                python bhunaksha_download.py
"""
import argparse, io, math, re, time
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit

from PIL import Image, ImageChops
from reportlab.lib.utils import ImageReader
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

SITE = "https://bhunaksha.bihar.gov.in/10/indexmain.jsp"
Image.MAX_IMAGE_PIXELS = None


def options(sel):
    return sel.evaluate("s => [...s.options].map(o => ({v: o.value, t: o.text.trim()}))")


def choose(page, sel, prefix):
    for _ in range(80):  # list AJAX se aati hai, thoda wait
        for o in options(sel):
            if o["t"].startswith(prefix):
                sel.select_option(o["v"])
                page.wait_for_timeout(500)
                return o["t"]
        page.wait_for_timeout(250)
    raise RuntimeError(f"'{prefix}' wala option nahi mila: {options(sel)[:5]}")


def fetch_big(request, url, scale, dpi, label_dpi, tile=2000, delay=0.1):
    """WMS URL ke BBOX ko tiles me high resolution par laata hai."""
    u = urlsplit(url)
    q = dict(parse_qsl(u.query, keep_blank_values=True))
    x0, y0, x1, y1 = map(float, q["BBOX"].split(","))
    mpp = scale * 0.0254 / dpi  # ek pixel = kitne meter zameen
    W, H = math.ceil((x1 - x0) / mpp), math.ceil((y1 - y0) / mpp)
    img = Image.new("RGB", (W, H), "white")
    for top in range(0, H, tile):
        for left in range(0, W, tile):
            w, h = min(tile, W - left), min(tile, H - top)
            box = (x0 + left * mpp, y1 - (top + h) * mpp,
                   x0 + (left + w) * mpp, y1 - top * mpp)
            q.update(WIDTH=w, HEIGHT=h, BBOX=",".join(map(str, box)),
                     FORMAT_OPTIONS=f"dpi:{label_dpi}")
            r = request.get(urlunsplit(u._replace(query=urlencode(q))), timeout=120000)
            if "image" not in r.headers.get("content-type", ""):
                raise RuntimeError("Server ne image nahi di: " + r.text()[:300])
            part = Image.open(io.BytesIO(r.body())).convert("RGBA")
            img.paste(part, (left, top), part)
            if delay > 0:
                time.sleep(delay)
    return img


def format_title(name, sheet_txt):
    m = re.match(r"^\d+\s+(.+?)\((\d+)\)\s*$", name)
    if m:
        mauza_name, thana_no = m.group(1).strip(), m.group(2)
        return f"Udwant Nagar RS | Mauza: {mauza_name} | Thana No.: {thana_no} | Sheet: {sheet_txt}"
    return f"Udwant Nagar RS | Mauza: {name} | Sheet: {sheet_txt}"


def save_pdf(img, path, title, scale, dpi):
    bbox = ImageChops.difference(img, Image.new("RGB", img.size, "white")).getbbox()
    if not bbox:
        raise RuntimeError("Map khaali aaya")
    img = img.crop(bbox)
    iw, ih = (s / dpi * 72 for s in img.size)
    m, foot = 10 * mm, 30 * mm
    pw, ph = max(iw + 2 * m, 200 * mm), ih + foot + 2 * m
    tmp_path = path.with_suffix(".pdf.tmp")
    c = canvas.Canvas(str(tmp_path), pagesize=(pw, ph))
    c.drawImage(ImageReader(img), m, foot + m, iw, ih)
    c.setFont("Helvetica", 11)
    c.drawString(m, 25 * mm, f"{title} | Scale 1:{scale} (print at 100% / Actual size)")
    # 1000 links = 660 ft = 201.168 m -> 5 segments of 200 links each
    seg = (201.168 / 5) * 1000 / scale * mm
    for i in range(5):
        c.setFillGray(0 if i % 2 == 0 else 1)
        c.rect(m + i * seg, 14 * mm, seg, 3 * mm, fill=1)
    c.setFillGray(0)
    for i in range(6):
        c.drawCentredString(m + i * seg, 9 * mm, str(i * 200))
    c.drawString(m + 5 * seg + 6 * mm, 9 * mm, "links (1000 link = 660 ft.)")
    c.drawString(m, 3 * mm, "Reference copy only, not a certified map.")
    c.save()
    tmp_path.replace(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--scale", type=int, default=4000)
    ap.add_argument("--dpi", type=int, default=300)
    ap.add_argument("--label-dpi", type=int, default=200, help="plot number ka size")
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--delay", type=float, default=0.1)
    a = ap.parse_args()
    out = Path("udwantnagar_maps")
    out.mkdir(exist_ok=True)

    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        page = p.chromium.launch(headless=False).new_page()
        seen = []
        page.on("request", lambda r: seen.append(r.url)
                if "/WMS?" in r.url and "VILLAGE_MAP" in r.url and "BBOX=" in r.url else None)
        page.goto(SITE, timeout=120000)
        page.wait_for_timeout(2000)

        sels = page.locator("select")
        d = next(i for i in range(sels.count())
                 if any("BHOJPUR" in o["t"] for o in options(sels.nth(i))))
        district, subdiv, circle, mauza, survey, inst, sheet = (sels.nth(d + i) for i in range(7))

        print("District:", choose(page, district, "29"))
        print("Subdiv:", choose(page, subdiv, "01"))
        old_mauzas = [o["t"] for o in options(mauza)]
        print("Circle:", choose(page, circle, "04"))
        for _ in range(30):
            cur = [o["t"] for o in options(mauza)]
            if cur != old_mauzas and any(re.match(r"\d", t) for t in cur):
                break
            page.wait_for_timeout(500)
        page.wait_for_timeout(1500)
        mauzas = [o["t"] for o in options(mauza) if re.match(r"\d", o["t"])]
        print(len(mauzas), "mauza mile")

        failed = []
        for name in mauzas[: a.limit or None]:
            try:
                choose(page, mauza, name)
                choose(page, survey, "RS")
                i_opts = [o["t"] for o in options(inst) if o["v"] and not o["t"].startswith("--")]
                for i_txt in i_opts:
                    choose(page, inst, i_txt)
                    for _ in range(20):
                        s_opts = [o["t"] for o in options(sheet) if o["v"] and not o["t"].startswith("--")]
                        if s_opts:
                            break
                        page.wait_for_timeout(500)
                    for s_txt in s_opts:
                        fname = re.sub(r'[\\/:*?"<>| ]+', "_", f"{name}_{i_txt}_{s_txt}") + ".pdf"
                        if (out / fname).exists():
                            continue
                        seen.clear()
                        choose(page, sheet, s_txt)
                        for _ in range(30):
                            if seen:
                                break
                            page.wait_for_timeout(500)
                        if not seen:
                            raise RuntimeError("WMS request nahi dikhi")
                        img = fetch_big(page.request, seen[-1], a.scale, a.dpi, a.label_dpi, delay=a.delay)
                        # PDF ka default font Hindi nahi likh sakta
                        title = format_title(name, s_txt)
                        save_pdf(img, out / fname, title, a.scale, a.dpi)
                        print("OK", fname, flush=True)
            except Exception as e:
                print("FAIL", name, e, flush=True)
                failed.append(name)
        print("Fail hue:", failed or "koi nahi")


if __name__ == "__main__":
    main()

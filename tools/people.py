"""Step 1 of 2: packs each person's pictures into one, and gives everyone a skin tone that fits Dhaka.
Run: python tools/people.py && node tools/people.mjs"""
import glob, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = os.environ.get('ROCKETBOX', 'D:/github plugin/rocketbox') + '/Assets/Avatars/*/'
ROOT = os.path.join(os.path.dirname(__file__), '..')
OUT, TMP = os.path.join(ROOT, 'public/people'), os.path.join(ROOT, '.cache/people')
# Name, and the skin tone to aim for. None keeps the tone they came with.
WHO = [('Male_Adult_15', None), ('Male_Adult_17', None), ('Male_Adult_11', (158, 108, 80)), ('Wood_Male_01', (134, 90, 66)), ('Business_Male_06', (150, 103, 78)),
       ('Female_Adult_06', (166, 117, 90)), ('Female_Adult_10', (172, 124, 97)), ('Female_Adult_09', (154, 106, 81))]

# Clothes the game may dye: how much lighter, which columns of the picture, and which rows hold the sleeves.
DYE = {'Male_Adult_11': (3.4, (330, 660), (430, 625)), 'Wood_Male_01': (1.15, (330, 700), (440, 880)), 'Business_Male_06': (1, (330, 700), (440, 860)),
       'Female_Adult_06': (1.75, (0, 1024), None), 'Male_Adult_15': (1.08, (0, 1024), None), 'Female_Adult_09': (1.7, (300, 720), (290, 520))}


def soft(m): return np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.6))) / 255


def skin(a, red, blue):
    """How much each point looks like skin, 0 to 1. Skin is clearly redder than it is green, and has little blue."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return soft(np.minimum(np.clip((r - g - red) / 8, 0, 1), np.clip((r - b - blue) / 10, 0, 1)) * np.clip((a.mean(-1) - 45) / 30, 0, 1))


def tone(a, m, want, usual):
    """Moves skin to another tone. Bright studio light on the skin is calmed down too."""
    light = a.mean(-1, keepdims=True) / usual.mean()
    new = np.array(want) * np.where(light > 1, light ** 0.55, light) * (a / a.mean(-1, keepdims=True).clip(1)) / (usual / usual.mean())
    return a + (new - a) * m[..., None]


def plain(a, gain):
    """Cloth without its own colour, so the game can dye it."""
    l = a @ np.array([.3, .59, .11]); return np.repeat((l * gain).clip(0, 245)[..., None], 3, -1)


def checks(w, h):
    """Lungi cloth in white and grey. The game gives it a colour."""
    im = Image.new('RGB', (w, h), (236, 234, 230)); d = ImageDraw.Draw(im, 'RGBA')
    for at in range(0, w, 128): d.rectangle((at, 0, at + 40, h), fill=(20, 26, 44, 120)); d.rectangle((at + 66, 0, at + 72, h), fill=(255, 255, 255, 230)); d.rectangle((at + 92, 0, at + 95, h), fill=(130, 30, 30, 130))
    for at in range(0, h, 61): d.rectangle((0, at, w, at + 19), fill=(20, 26, 44, 120)); d.rectangle((0, at + 32, w, at + 34), fill=(255, 255, 255, 230)); d.rectangle((0, at + 45, w, at + 46), fill=(130, 30, 30, 130))
    noise = np.random.default_rng(3).normal(0, 5, (h, w, 1)); fold = (np.sin(np.linspace(0, 58, w)) * 7 + np.sin(np.linspace(1, 23, w)) * 6)[None, :, None]
    return Image.fromarray(np.clip(np.asarray(im).astype(float) + noise + fold, 0, 255).astype('uint8'))


os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)
for name, want in WHO:
    at = SRC + name + '/Textures/*'
    body, head = (np.asarray(Image.open(glob.glob(at + k + '_color.tga')[0]).convert('RGB').resize(size, Image.LANCZOS)).astype(float) for k, size in (('body', (1024, 1024)), ('head', (1024, 720))))
    mb, mh = skin(body, 20, 32), skin(head, 14, 24)
    usual = np.median(head[(mh > .9) & (head.mean(-1) > 90)], 0)
    if want:
        dark = soft((head.mean(-1) < 112) * 1.) if name in ('Male_Adult_11', 'Female_Adult_09') else np.zeros(mh.shape)
        dark[560:, 500:] *= name == 'Female_Adult_09'
        body, head = tone(body, mb, want, usual), tone(head, mh * (1 - dark), want, usual) * (1 - dark[..., None] * .62)
    cloth = 1 - mb
    if name in DYE:
        gain, (x0, x1), sleeves = DYE[name]; at_x = np.zeros((1024, 1024)); at_x[:, x0:x1] = 1
        if sleeves: at_x[sleeves[0]:sleeves[1]] = 1
        cloth = cloth * at_x; body += (plain(body, gain) - body) * cloth[..., None]
    if name == 'Male_Adult_17':
        mark = body[490:540, 490:600]; mark[mark.mean(-1) > 60] = (24, 26, 34)
    sheet = Image.new('RGBA', (2048, 1024), (128, 128, 128, 255))
    sheet.paste(Image.fromarray(np.clip(body, 0, 255).astype('uint8')), (0, 0)); sheet.paste(Image.fromarray(np.clip(head, 0, 255).astype('uint8')), (1024, 0))
    extra = glob.glob(at + 'opacity_color.tga')
    if extra:
        e = np.asarray(Image.open(extra[0]).convert('RGBA').resize((1024, 304), Image.LANCZOS)).astype(float)
        if name == 'Female_Adult_09': e[..., :3] = np.repeat(e[..., :3].min(-1, keepdims=True), 3, -1) * (.62, .5, .42)
        fringe = Image.fromarray(e.astype('uint8'))
    sheet.paste(fringe if extra else checks(1024, 304).convert('RGBA'), (1024, 720))
    (sheet if extra else sheet.convert('RGB')).save(f'{OUT}/{name}.webp', quality=82, method=5)
    Image.fromarray((cloth * 255).astype('uint8')).resize((256, 256)).save(f'{TMP}/{name}.png'); np.asarray(Image.fromarray((cloth * 255).astype('uint8')).resize((256, 256))).tofile(f'{TMP}/{name}.mask')
    print(name, 'skin was', usual.astype(int), 'body skin', round(float(mb.mean()), 2), os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')

// Settings in Steam JP 15612042 are individual RGBA8 sprites. Match the
// complete image after a size check. Unknown uploads always pass through.
typedef enum {
    LABEL_TITLE, LABEL_SUBTITLE, LABEL_SECTION, LABEL_LABEL, LABEL_HELP,
    LABEL_DETAIL, LABEL_OPTION, LABEL_SELECTED, LABEL_ACTION
} LabelStyle;

typedef struct {
    int w, h;
    uint fingerprint;
    LabelStyle style;
    const WCHAR *text, *hint;
} Label;
#include "labels.h"

static const Label *findLabel(int w, int h, const byte *pixels) {
    uint hash = 2166136261u;
    int computed = 0;
    for (size_t i = 0; i < sizeof(labels) / sizeof(labels[0]); ++i) {
        const Label *label = &labels[i];
        if (label->w != w || label->h != h) continue;
        if (!computed) {
            // FNV-1a over the tightly packed RGBA bytes, including alpha.
            for (int p = 0; p < w * h * 4; ++p) hash = (hash ^ pixels[p]) * 16777619u;
            computed = 1;
        }
        if (hash == label->fingerprint) return label;
    }
    return NULL;
}

static void colorPixel(byte *p, uint rgb, byte alpha) {
    p[0] = rgb >> 16;
    p[1] = rgb >> 8;
    p[2] = rgb;
    p[3] = alpha;
}

// Keep the original button frame. All small buttons have a 56px frame
// with variable transparent padding. The five action buttons are 76px tall.
static void clearLabel(const Label *label, byte *rgba) {
    int button = label->style == LABEL_OPTION || label->style == LABEL_SELECTED ||
                 label->style == LABEL_ACTION;
    int top = (label->h - 56) / 2;
    int bottom = top + 56;
    if (label->style == LABEL_ACTION) { top = 0; bottom = label->h; }
    if (button) {
        // Some selected sprites have asymmetric padding.
        for (int y = 0; y <= label->h - 56; ++y) {
            if (rgba[(label->w * y + 12) * 4 + 3] > 192) {
                top = y;
                bottom = y + (label->style == LABEL_ACTION ? 76 : 56);
                break;
            }
        }
    }
    for (int y = 0; y < label->h; ++y) {
        for (int x = 0; x < label->w; ++x) {
            byte *p = rgba + 4 * (y * label->w + x);
            if (!button) {
                colorPixel(p, 0xffffff, 0);
            } else if (y < top || y >= bottom) {
                colorPixel(p, 0, 0);
            } else if (x >= 6 && x < label->w - 6 && y >= top + 5 && y < bottom - 5) {
                int stripe = (y - top) % 4 == 0;
                if (label->style == LABEL_OPTION)
                    colorPixel(p, 0x080f1e, stripe ? 215 : 195);
                else if (label->style == LABEL_SELECTED)
                    colorPixel(p, stripe ? 0x0a68b8 : 0x107ed4, 250);
                else
                    colorPixel(p, stripe ? 0x143775 : 0x1d4a91, 202);
            }
        }
    }
}

// Measure the actual ink rather than the font line height. Short help
// sprites are only 33px high, and the two Windows fonts differ in ascent.
static int drawLine(HDC dc, byte *mask, byte *rgba, const Label *label,
                    const WCHAR *text, int px, int left, int centered, uint rgb) {
    const MAT2 identity = {{0,1}, {0,0}, {0,0}, {0,1}};
    int w = label->w, h = label->h;
    int right = centered ? w - left : w - 1;
    for (; px >= 20; px -= 2) {
        HFONT font = CreateFontW(-px, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE, FONT_CHARSET,
            OUT_TT_ONLY_PRECIS, CLIP_DEFAULT_PRECIS, ANTIALIASED_QUALITY, DEFAULT_PITCH, FONT_FACE);
        if (!font) return 0;
        HGDIOBJ prev = SelectObject(dc, font);
        int width = 0, ascent = 0, descent = 0;
        GLYPHMETRICS gm;
        int ok = prev != NULL;
        for (const WCHAR *ch = text; ok && *ch; ++ch) {
            if (GetGlyphOutlineW(dc, *ch, GGO_METRICS, &gm, 0, NULL, &identity) == GDI_ERROR) {
                ok = 0;
                break;
            }
            width += gm.gmCellIncX;
            if (gm.gmptGlyphOrigin.y > ascent) ascent = gm.gmptGlyphOrigin.y;
            int below = (int)gm.gmBlackBoxY - gm.gmptGlyphOrigin.y;
            if (below > descent) descent = below;
        }
        int fits = width <= right - left && ascent + descent <= h - 1;
        if (ok && fits) {
            int pen = left + (centered ? (right - left - width) / 2 : 0);
            int baseline = (h - ascent - descent) / 2 + ascent;
            for (const WCHAR *ch = text; *ch; ++ch) {
                DWORD n = GetGlyphOutlineW(dc, *ch, GGO_GRAY8_BITMAP, &gm, 128 * 128, mask, &identity);
                if (!n || n > 128 * 128 || gm.gmBlackBoxX > 128 || gm.gmBlackBoxY > 128) {
                    ok = 0;
                    break;
                }
                int stride = (gm.gmBlackBoxX + 3) & ~3;
                for (int y = 0; y < (int)gm.gmBlackBoxY; ++y) {
                    int dy = baseline - gm.gmptGlyphOrigin.y + y;
                    if ((uint)dy >= (uint)h) continue;
                    for (int x = 0; x < (int)gm.gmBlackBoxX; ++x) {
                        int dx = pen + gm.gmptGlyphOrigin.x + x;
                        if ((uint)dx >= (uint)w) continue;
                        int a = mask[y * stride + x];
                        if (!a) continue;
                        byte *p = rgba + 4 * (dy * w + dx);
                        // Straight alpha, matching the game's RGBA8 textures.
                        int bg = (64 - a) * p[3], fg = a * 255;
                        for (int k = 0; k < 3; ++k) {
                            byte color = rgb >> (16 - 8 * k);
                            p[k] = (color * fg + p[k] * bg) / (fg + bg);
                        }
                        p[3] = (fg + bg + 32) / 64;
                    }
                }
                pen += gm.gmCellIncX;
            }
        }
        if (prev) SelectObject(dc, prev);
        DeleteObject(font);
        if (!ok) return 0;
        if (fits) return left + width;
    }
    return 0;
}

static int drawLabel(byte *rgba, const Label *label) {
    HDC dc = CreateCompatibleDC(NULL);
    if (!dc) return 0;
    byte *mask = HeapAlloc(GetProcessHeap(), 0, 128 * 128);
    if (!mask) { DeleteDC(dc); return 0; }
    int px = 34, left = 1, centered = 0;
    uint rgb = 0xffffff;
    switch (label->style) {
        case LABEL_TITLE: px = 78; break;
        case LABEL_SUBTITLE: rgb = 0xd6dce6; break;
        case LABEL_SECTION: px = 46; break;
        case LABEL_LABEL: px = 42; left = 7; break;
        case LABEL_HELP: px = 33; rgb = 0xc2dafc; break;
        case LABEL_DETAIL: break;
        case LABEL_OPTION: rgb = 0xb5c4d5; /* fall through */
        case LABEL_SELECTED: px = 32; left = 9; centered = 1; break;
        case LABEL_ACTION: px = 40; left = 10; centered = 1; break;
    }
    clearLabel(label, rgba);
    int end = drawLine(dc, mask, rgba, label, label->text, px, left, centered, rgb);
    if (end && label->hint)
        end = drawLine(dc, mask, rgba, label, label->hint, 33, end + 28, 0, 0xe0eaff);
    HeapFree(GetProcessHeap(), 0, mask);
    DeleteDC(dc);
    return end != 0;
}

// Riviera, Steam JP 15612042. Build the Chinese atlas on the
// user's machine with Windows GDI. No texture or font files are distributed.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include "glyphs.h"

#ifdef TRADITIONAL_CHINESE
#define FONT_CHARSET CHINESEBIG5_CHARSET
#define FONT_FACE L"Microsoft JhengHei"
#else
#define FONT_CHARSET GB2312_CHARSET
#define FONT_FACE L"Microsoft YaHei"
#endif

enum { CELL = 68, COLS = 58, ROWS = 37, W = COLS * CELL, H = ROWS * CELL };
typedef unsigned char byte;
typedef unsigned int uint;
__declspec(dllimport) void glTexImage2D(uint, int, int, int, int, int, uint, uint, const void *);

static int isFontAtlas(const byte *pixels) {
    // Different scenes use different antialiasing. Check the transparency
    // gaps between columns instead of expecting identical pixel data.
    unsigned edges = 0, centers = 0;
    for (int row = 0; row < H; row++) {
        for (int col = 0; col < W; col += CELL) {
            int alpha = (row * W + col) * 4 + 3;
            edges += pixels[alpha] > 48;
            centers += pixels[alpha + CELL / 2 * 4] > 48;
        }
    }
    return centers > W * H / CELL / 4 && edges * 8 < centers;
}

static void drawGlyphs(byte *rgba) {
    HDC dc = CreateCompatibleDC(NULL);
    if (!dc) return;
    HFONT font = CreateFontW(-56, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE, FONT_CHARSET,
        OUT_TT_ONLY_PRECIS, CLIP_DEFAULT_PRECIS, ANTIALIASED_QUALITY, DEFAULT_PITCH,
        FONT_FACE);
    if (!font) { DeleteDC(dc); return; }
    HGDIOBJ previous = SelectObject(dc, font);
    TEXTMETRICW metrics;
    const MAT2 identity = {{0,1}, {0,0}, {0,0}, {0,1}};
    byte *mask = HeapAlloc(GetProcessHeap(), 0, 128 * 128);
    if (mask && GetTextMetricsW(dc, &metrics)) {
        int baseline = (CELL - metrics.tmHeight) / 2 + metrics.tmAscent;
        for (unsigned i = 0; i < sizeof(glyphs) / sizeof(glyphs[0]); i++) {
            GLYPHMETRICS gm;
            int slot = glyphs[i].slot;
            DWORD size = GetGlyphOutlineW(dc, glyphs[i].ch, GGO_GRAY8_BITMAP, &gm,
                128 * 128, mask, &identity);
            if (slot >= COLS * ROWS || !size || size == GDI_ERROR ||
                gm.gmBlackBoxX > 128 || gm.gmBlackBoxY > 128) continue;
            int x0 = (CELL - gm.gmCellIncX) / 2 + gm.gmptGlyphOrigin.x;
            int y0 = baseline - gm.gmptGlyphOrigin.y;
            int stride = (gm.gmBlackBoxX + 3) & ~3;
            int start = (slot / COLS * W + slot % COLS) * CELL;
            for (int y = 0; y < CELL; y++) {
                for (int x = 0; x < CELL; x++) {
                    int x1 = x - x0, y1 = y - y0;
                    int a = 0;
                    if ((uint)x1 < gm.gmBlackBoxX && (uint)y1 < gm.gmBlackBoxY)
                        a = mask[y1 * stride + x1];
                    byte *p = rgba + 4 * (start + y * W + x);
                    p[0] = p[1] = p[2] = 255;
                    p[3] = (byte)((a * 255 + 32) / 64);
                }
            }
        }
    }
    if (mask) HeapFree(GetProcessHeap(), 0, mask);
    SelectObject(dc, previous);
    DeleteObject(font);
    DeleteDC(dc);
}

#include "sprites.h"

// Never write to the caller's buffer. Pass the original pixels through on
// unknown images, allocation failures or incomplete label rendering.
void ZhglTexImage2D(uint target, int level, int internal, int w, int h, int border,
                    uint format, uint type, const void *pixels) {
    byte *copy = NULL;
    const void *result = pixels;
    if (target == 0x0de1 && !level && !border && format == 0x1908 && type == 0x1401 && pixels) {
        int atlas = w == W && h == H && isFontAtlas(pixels);
        const Label *label = h <= 128 || (w == 817 && h == 258) ? findLabel(w, h, pixels) : NULL;
        if (atlas || label) {
            size_t n = (size_t)w * h * 4;
            copy = HeapAlloc(GetProcessHeap(), 0, n);
            if (copy) {
                for (size_t i = 0; i < n; i++) copy[i] = ((const byte *)pixels)[i];
                if (atlas) drawGlyphs(copy);
                if (atlas || drawLabel(copy, label)) result = copy;
            }
        }
    }
    glTexImage2D(target, level, internal, w, h, border, format, type, result);
    if (copy) HeapFree(GetProcessHeap(), 0, copy);
}

// Outlines of the glass title on dewentao.com/3d (js/glass.js), taken from an installed font.
//   swift 3d/scripts/glass_outline.swift "DEWEN\nTAO" "Avenir Next Heavy" > public/3d/data/glass-title.json
// Lines are centred. Units: 1000 = one em, y up, origin = the middle of the whole title. "curves" holds one cubic Bézier
// per 8 numbers; "exit" is the middle and radius of the widest round hole (the O; of several, the last), which the camera dives through.
import CoreText
import Foundation
let a = CommandLine.arguments
guard a.count > 2 else { print("glass_outline.swift \"TEXT\" \"Font name\""); exit(1) }
let lines = a[1].replacingOccurrences(of: "\\n", with: "\n").components(separatedBy: "\n"), em: CGFloat = 1000, lead: CGFloat = 0.98, track = 0.02
let font = CTFontCreateWithName(a[2] as CFString, em, nil)
guard (CTFontCopyFullName(font) as String).lowercased() == a[2].lowercased() else { FileHandle.standardError.write("font not found: \(a[2])\n".data(using: .utf8)!); exit(1) }
var cubics: [[CGPoint]] = [], holes: [(CGPoint, CGFloat)] = []
for (i, s) in lines.enumerated() {
    let l = CTLineCreateWithAttributedString(NSAttributedString(string: s, attributes: [kCTFontAttributeName as NSAttributedString.Key: font, kCTKernAttributeName as NSAttributedString.Key: track * Double(em)]))
    let b = CTLineGetBoundsWithOptions(l, .useGlyphPathBounds), dx = -b.midX, dy = -CGFloat(i) * lead * em
    for run in CTLineGetGlyphRuns(l) as! [CTRun] {
        let n = CTRunGetGlyphCount(run); var g = [CGGlyph](repeating: 0, count: n), p = [CGPoint](repeating: .zero, count: n)
        CTRunGetGlyphs(run, CFRange(), &g); CTRunGetPositions(run, CFRange(), &p)
        for k in 0..<n {
            guard let path = CTFontCreatePathForGlyph(font, g[k], nil) else { continue }
            let t = CGAffineTransform(translationX: dx + p[k].x, y: dy); var cur = CGPoint.zero, start = CGPoint.zero, box = CGRect.null, boxes: [CGRect] = []
            func put(_ c1: CGPoint, _ c2: CGPoint, _ e: CGPoint) { cubics.append([cur, c1, c2, e]); cur = e }
            func line(_ e: CGPoint) { if hypot(e.x - cur.x, e.y - cur.y) > 0.01 { put(CGPoint(x: cur.x + (e.x - cur.x) / 3, y: cur.y + (e.y - cur.y) / 3), CGPoint(x: cur.x + (e.x - cur.x) * 2 / 3, y: cur.y + (e.y - cur.y) * 2 / 3), e) } }
            path.applyWithBlock { el in let q = el.pointee.points; func P(_ j: Int) -> CGPoint { let r = q[j].applying(t); box = box.union(CGRect(origin: r, size: .zero)); return r }
                switch el.pointee.type {
                case .moveToPoint: box = .null; cur = P(0); start = cur
                case .addLineToPoint: line(P(0))
                case .addQuadCurveToPoint: let c = P(0), e = P(1); put(CGPoint(x: cur.x + (c.x - cur.x) * 2 / 3, y: cur.y + (c.y - cur.y) * 2 / 3), CGPoint(x: e.x + (c.x - e.x) * 2 / 3, y: e.y + (c.y - e.y) * 2 / 3), e)
                case .addCurveToPoint: let c = P(0), d = P(1), e = P(2); put(c, d, e)
                case .closeSubpath: line(start); boxes.append(box)
                @unknown default: break } }
            if boxes.count == 2 { let h = boxes.min { $0.width < $1.width }!; if abs(h.width / h.height - 1) < 0.25 { holes.append((CGPoint(x: h.midX, y: h.midY), min(h.width, h.height) / 2)) } }
        }
    }
}
var x0 = CGFloat.infinity, x1 = -CGFloat.infinity, y0 = CGFloat.infinity, y1 = -CGFloat.infinity
for c in cubics { for p in c { x0 = min(x0, p.x); x1 = max(x1, p.x); y0 = min(y0, p.y); y1 = max(y1, p.y) } }
let mx = (x0 + x1) / 2, my = (y0 + y1) / 2
func n(_ v: CGFloat) -> String { let s = String(format: "%.1f", Double(v)); return s.hasSuffix(".0") ? String(s.dropLast(2)) : s }
var nums: [String] = []
for c in cubics { for p in c { nums.append(n(p.x - mx)); nums.append(n(p.y - my)) } }
let widest = holes.map { $0.1 }.max() ?? 0          // the O, not the small eye of an R or a P
let exit3 = holes.last { $0.1 > widest * 0.98 }.map { [n($0.0.x - mx), n($0.0.y - my), n($0.1)] } ?? []
print("{\"text\": \"\(lines.joined(separator: "\\n"))\", \"font\": \"\(a[2])\", \"w\": \(n(x1 - x0)), \"h\": \(n(y1 - y0)), \"cap\": \(n(CTFontGetCapHeight(font))),")
print("\"exit\": [\(exit3.joined(separator: ", "))],\n\"curves\": [\(nums.joined(separator: ","))]}")

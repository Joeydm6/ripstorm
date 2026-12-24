from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
f=TTFont('node_modules/@fontsource/saira-extra-condensed/files/saira-extra-condensed-latin-900-normal.woff2');g=f.getGlyphSet();cm=f.getBestCmap();H=f['OS/2'].sCapHeight
k=200/H
def path(t,x0=0,sk=.2,tr=6):
    x=x0;o=[]
    for c in t:
        n=cm[ord(c)];p=SVGPathPen(g,ntos=lambda v:f'{v:.1f}'.rstrip('0').rstrip('.'));g[n].draw(TransformPen(p,(k,0,sk*k,-k,x,200)));o.append(p.getCommands());x+=g[n].width*k+tr
    return ' '.join(o),x
d,w=path('RIPSTORM',10);W=w+50
import math
# bliksem van linksonder naar rechtsboven, dwars door het woord
cx=W*.5
bolt=[(-10,176),(W*.30,128),(W*.27,104),(W*.60,84),(W*.565,62),(W+14,18),(W*.64,92),(W*.675,113),(W*.35,136),(W*.38,158)]
up=[(-60,-80),(W+80,-80),(W+80,8),(W*.60,72),(W*.62,94),(W*.31,117),(W*.34,143),(-60,188)]
lo=[(-60,188),(W*.34,143),(W*.31,117),(W*.62,94),(W*.60,72),(W+80,8),(W+80,300),(-60,300)]
P=lambda a:' '.join(f'{x:.0f},{y:.0f}' for x,y in a)
defs=f'''<defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="200" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".34" stop-color="#b9d3d1"/><stop offset=".47" stop-color="#5f8b8c"/><stop offset=".5" stop-color="#123d42"/><stop offset=".56" stop-color="#86b0ae"/><stop offset=".8" stop-color="#eefaf8"/><stop offset="1" stop-color="#a9c9c6"/></linearGradient><clipPath id="u"><polygon points="{P(up)}"/></clipPath><clipPath id="l"><polygon points="{P(lo)}"/></clipPath></defs>'''
def half(cl,dx,dy): return f'<g transform="translate({dx} {dy})"><g clip-path="url(#{cl})"><path d="{d}" transform="translate(5 7)" fill="#06191c" stroke="#06191c" stroke-width="16" stroke-linejoin="round"/><path d="{d}" fill="none" stroke="#06191c" stroke-width="14" stroke-linejoin="round"/><path d="{d}" fill="url(#c)"/></g></g>'
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-34 -34 {W+70:.0f} 278" role="img" aria-label="Ripstorm">{defs}{half("u",-7,-6)}{half("l",7,6)}<polygon points="{P(bolt)}" fill="#f5e90a" stroke="#06191c" stroke-width="7" stroke-linejoin="round" paint-order="stroke"/></svg>'
open('public/logo.svg','w').write(svg)
r,rw=path('R',118,.2)
ic=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="c" x1="0" y1="0" x2="0" y2="200" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#8fb4b3"/><stop offset=".5" stop-color="#123d42"/><stop offset=".58" stop-color="#9fc4c2"/><stop offset="1" stop-color="#f4fffd"/></linearGradient></defs><rect width="400" height="400" fill="#0f3b40"/><path d="M0 260 400 90V400H0Z" fill="#0a2529"/><g transform="translate(200 200) scale(1.42) translate({-(118+rw)/2-14:.0f} -100)"><path d="{r}" fill="none" stroke="#06191c" stroke-width="18" stroke-linejoin="round"/><path d="{r}" fill="url(#c)"/></g><polygon points="-10,300 190,205 168,172 410,60 226,192 250,226 40,330" fill="#f5e90a" stroke="#06191c" stroke-width="10" stroke-linejoin="round"/></svg>'''
open('public/icon.svg','w').write(ic);print(W)

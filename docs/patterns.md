# Patterns

How Fouadi's geometric ornament is made. Majewski's paper is taken as rules: a reference photo gives
colour, material and feel; the geometry is designed by these rules, not copied from the photo and
never drawn freehand. Free libraries of Islamic geometry may help, each item's licence checked before
anything of it ships.

## Sources

- Mirosław Majewski, _Geometric Pattern and its Geometry, Part 4: Geometry from the Mughals'
  land_, The Electronic Journal of Mathematics and Technology 15(1), pp. 23–42
  ([PDF](https://ejmt.mathandtech.org/Contents/eJMT_v15n1p2.pdf)). Its author donated it to the
  public domain. Parts 1 to 3 (eJMT 14(2), 14(3); ATCM 2020) cover the general method.
- E. H. Hankin, _The Drawing of Geometric Patterns in Saracenic Art_ (1925), and C. S. Kaplan,
  _Islamic star patterns from polygons in contact_ (2005): the method of rule 2.

## Rules

1. **Choose a family by its local symmetry, and keep to its angles and edges.**
   - Hexagonal: shapes from the equilateral triangle, angles n·30°; isometric grids made by
     dividing a triangle's edges into equal parts; regular hexagons in two sizes are typical.
   - Octagonal: angles 90°, 135° and 225°; edges of two lengths only; an eight-point star has all
     its edges equal; √2 sections (side and diagonal) give the variable rectangular grids.
   - Decagonal: decagons, pentagons, trapezia and long triangles (a tenth of a decagon); edges of
     three lengths in the golden ratio.
   - Dodecagonal: tessellations of regular polygons (triangles, squares, hexagons, dodecagons).
     Hexagonal symmetry is compatible with it; octagonal only weakly (common factor 4).
2. **Contour, then tessellation, then pattern.** The pattern's lines leave the midpoints of the
   tessellation's edges at one contact angle and cross straight through each midpoint, so a line
   never bends where two tiles meet.
3. **Repeat by the template's own rule:** translate a hexagonal tile or a large square; reflect a
   rectangle or a small square about its edges; rotate a triangle 60° about a vertex; rotate a
   decagonal strip 180°.
4. **Plan the panel for whole repeats, its edges on mirror lines:** quarter stars in the corners,
   half stars along the sides.
5. **Few pieces, regular ones:** stars with equal edges, shapes from the family's angles. Thick
   bands, where a design has them, are thick segments drawn over the lines.
6. **Colour by piece, as stone and wood are cut:** each kind of piece takes one material, with a
   small variation from piece to piece; local colours (in Mughal work: sepia, ochre, black,
   white); a flower may sit at a star's centre. Mother-of-pearl goes in small pieces and
   carvings, not on large surfaces; which pieces take it is decided pattern by pattern.
7. **No decorative borders around a pattern** (fillets, dotted strips): the pattern itself is the
   ornament. In backgrounds a pattern is drawn large; it may also appear as
   faded lines only.
8. **Each component gets a pattern that fits it,** not one pattern stamped everywhere; and the page
   itself has one very large pattern, seen in a corner and fading away.

## Patterns in the app

| Look          | Where       | Pattern                                   | Construction                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------- | ----------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wood (dark)   | Page corner | A Damascene cabinet door, rebuilt by rule | Regular decagons on a 72° rhombic lattice with bowtie gaps. In each decagon Lee's ten-fold rosette: a {10/3} star with its tips at r/φ² on the midpoint axes, its lines run on as the petals' lower edges and radial sides, the petal tops on the decagon through the edge midpoints (not drawn across the gaps between petals, which open into dark five-armed stars). Hankin's lines at 18° in the bowties. Pearl: the star's kites, the petals and the bowtie hexagons, each set in the wood with one thin wooden margin; the joints between the star's kites are faint shadows with the wood just showing through; every other piece polished wood. Thin bone lines (about 1.8% of the decagon's apothem), even dark edges. Apothem 149 dp, a rosette centred 43 dp from the right edge and 39 dp from the top. |
| Wood          | Faint lines | The door's lines                          | The rosettes' and bowties' lines only, gold (#D9B168) at 24%.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Stone (light) | Page corner | Twelve-fold star field                    | 4.6.12 tessellation (dodecagons, hexagons, squares), contact angle 70°. Twelve-point stars split into a marble centre with a scalloped flower and black or grey points (alternating by row); jasper six-point stars; ochre four-point stars; marble petals. Repeats every 177 dp; a star sits in the corner itself.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Stone         | Faint lines | The field's lines                         | Stone brown (#9C8A78) at 40%.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Placement: a very large pattern on the page itself, seen in the top-right corner and fading away,
staying put as the page scrolls; and the same pattern as faint lines elsewhere, each place on its own
lattice and fading from its own point. An empty page's lines are the corner's own lattice, so they
line up with it. In numbers: the corner shows the pattern at half strength, fading as
(1 − d/422 dp)^1.5 from the screen's corner; faint lines fade as (1 − d/reach)^1.1. Where they show:

| Where         | Lattice                                                                                                               | Fades from                                       | Reach                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | --------------------------- |
| The hero      | Door 56 dp to the unit, a rosette 30% across and 70% down; field from the centre, its repeat fitted across near 82 dp | Its bottom-left corner                           | 0.95 of its diagonal        |
| Every sheet   | Door 56 dp, field repeating every 82 dp; a lattice point 70% across, 37 dp down                                       | Its top-right corner                             | 1.05 of its width           |
| The tab bar   | 31.7 dp to the unit, a lattice point at the top of the chosen tab                                                     | The chosen tab; the glow moves to the tab chosen | 140 dp, 1.4 times as strong |
| An empty page | The corner's, lined up with it                                                                                        | The room above its words                         | 150 dp, 1.6 times as strong |

The wird ring is cut into as many inlaid pieces as the look's star has points: ten of pearl for Wood,
twelve of black stone and jasper in turn for Stone, set one after another; the streak keeps its dots.
Everything keeps its physical corners in either reading direction. No borders: no frame round a hero
and no mark before a section's title.

Wood references: a Damascene mosaic box (an eight-point khatam star of two squares drawn in ladder
strips, fine bone ticks in ebony between bone lines; a micro-mosaic octagon in lemonwood, ebony and
red wood; pearl only in small triangles; grained walnut, cooler than warm brown) and a cabinet door
(a ten-fold rosette with a pearl star of kites and large pearl petals in mottled tortoiseshell, bone
strapwork). Pearl's place follows the piece: small triangles in the box, large petals in the door.

The generator is `scripts/patterns/` (`npm run patterns`, which needs Python with shapely, numpy
and pillow). It renders each corner with resvg into `assets/patterns/corner-*@{2,3}x.webp`, the fade
baked into the alpha, and writes each pattern's lines as one lattice cell into
`src/ui/patternCells.ts`, checked to tile the whole network; `src/ui/patternLines.ts` repeats the
cell over a hero of any size.

yellow=material('Citron','ffcf03',.245)
orange=material('Tangerine','ff5504',.23)
red=material('Candy','ee1226',.163,.18)
lilac=material('Amethyst','9452ff',.219,.06,.925)
mint=material('Lime','85e330',.396)
screen=material('LCD','41592f',.143,.37)
hide=material('Leather','ed560e',.48)
blue=material('Cobalt','1550fa',.209,.18)
visor=material('Iridium','49445c',.095,.89)
pink=material('Bubblegum','ff4e9e',.208)
enamel=material('Vermilion','ed0921',.184,.22)
tile=material('Emerald','00bc69',.273)
sky=material('Racing blue','0074f2',.188,.42)
leaf=material('Jade','12bf72',.39)
gold=material('Aurum','ffba22',.207,.88)
bronze=material('Relief','9c5202',.25,.87)
v,u=np.indices((2048,2048),dtype=np.float32)
r=((u+16*(v//32%2))%32-16)**2+(v%32-16)**2
texture('pebble',np.sqrt(np.maximum(191-r,0))*.57,2,[hide])
texture('satin',grain*.65,2,[yellow,leaf,mint])
del u,v,r
prizes=json.loads((root/'src/prizes.json').read_text())
def toy(index):
    d=prizes[index]
    y=2.763 if d['z']<-1 else 2.538 if d['z']<0 else 2.374
    return group(d['id'],None,(d['x'],y+d['shape'][1],d['z']),(0,d['turn'],0))
def eyes(p,x,y,z,w,h):
    for i in [-1,1]:
        ball(p,(i*x,y,z),(w,h,w*.7),grip)
        ball(p,(i*x-w*.27,y+h*.44,z+w*.53),(w*.2,)*3,pearl,seg=16)
def sculpt(p):
    # Fuse the resin volumes before attaching facial details.
    b.ops.object.select_all(action='DESELECT')
    for child in p.children: child.select_set(True)
    b.context.view_layer.objects.active=p.children[0]
    b.ops.object.join()
    b.ops.object.transform_apply(location=False,rotation=True,scale=True)
    o=b.context.object
    o.data.remesh_voxel_size=.016
    b.ops.object.voxel_remesh()
    smooth=o.modifiers.new("Polish","SMOOTH")
    smooth.factor=1
    smooth.iterations=9
    for f in o.data.polygons: f.use_smooth=True
def toys():
    p=toy(0)
    ball(p,(0,-.139,0),(.389,.257,.403),yellow)
    ball(p,(0,.137,.109),(.269,.265,.261),yellow)
    for i in [-1,1]:
        ball(p,(.327*i,-.115,-.03),(.091,.136,.233),yellow,(20,0,0))
    ball(p,(0,-.042,-.31),(.173,.136,.147),yellow,(40,0,0))
    eyes(p,.147,.189,.321,.037,.042)
    for j in [0,1]: ball(p,(0,.057+j*.059,.362),(.148+j*.013,.045,.118+.013*j),orange)
    p=toy(1)
    ball(p,(.05,-.046,0),(.279,.123,.131),red)
    for i in [-1,1]:
        for s in [-1,1]:
            ball(p,(i*.229+.042,-.229,s*.09),(.094,.224,.093),red,(s*-9,0,i*5))
        ball(p,(-.252,.282,i*.074),(.082,.177,.073),red,(-i*11,0,-14))
    ball(p,(-.198,.078,0),(.095,.186,.104),red,(0,0,22))
    ball(p,(-.341,.189,0),(.163,.101,.115),red,(0,0,9))
    ball(p,(.342,.113,0),(.079,.172,.085),red,(0,0,-24))
    cyl(p,(-.5,.162,0),.04,.046,red,side)
    p=toy(2)
    ball(p,(0,.064,0),(.343,.376,.323),lilac,seg=56)
    cyl(p,(0,-.149,0),.328,.432,lilac,e=.085)
    for j in range(8):
        a=j*pi/4
        ball(p,(.247*sin(a),-.295,.247*cos(a)),(.127,.13,.126),lilac)
    for i in [-1,1]: ball(p,(i*.323,-.076,0),(.11,.175,.102),lilac,(0,0,i*-40))
    sculpt(p)
    eyes(p,.126,.103,.293,.048,.092)
    p=toy(3)
    for z,m,t in [(-.084,mint,.173),(.007,rubber,.024),(.084,mint,.172)]:
        box(p,(0,0,z),(.648,.863,t),m,.082)
    box(p,(0,.146,.171),(.532,.435,.049),black,.024)
    box(p,(0,.156,.196),(.439,.308,.018),screen)
    label(p,(0,.169,.21),'CLAW.',.129,mint)
    for w,h in [(.207,.062),(.062,.207)]:
        box(p,(-.158,-.206,.187),(w,h,.057),black)
    for i in [-1,1]:
        cyl(p,(.161+i*.059,-.186+.037*i,.19),.054,.057,grip,front)
        box(p,(.04*i,-.316,.18),(.061,.024,.031),rubber)
    for i in range(5):
        box(p,(.142+i*.028,-.328,.172),(.013,.085,.01),ink,r=(0,0,-23))
    p=toy(4)
    ball(p,(0,0,0),(.394,)*3,hide,seg=96)
    for a in [(0,0,12),(0,0,102)]: ring(p,(0,0,0),.386,.013,ink,a)
    for i in [-1,1]:
        path=[]
        for j in range(32):
            a=j*pi/16
            t=.485+.236*cos(2*a)
            path.append((.386*cos(t)*cos(a),.386*cos(t)*sin(a),.386*i*sin(t)))
        line(p,path,.013,ink,True)
    p=toy(5)
    box(p,(0,-.127,-.171),(.442,.433,.207),blue,.08)
    ball(p,(0,-.129,0),(.229,.242,.182),blue)
    cyl(p,(0,.051,0),.225,.092,steel)
    ball(p,(0,.223,0),(.306,.259,.282),blue)
    ball(p,(0,.21,.125),(.278,.209,.186),steel)
    ball(p,(0,.21,.15),(.26,.194,.182),visor)
    box(p,(0,-.114,.17),(.217,.127,.048),pearl)
    for i in [-1,1]:
        cyl(p,(i*.292,.192,0),.094,.052,pearl,side)
        ball(p,(i*.246,-.135,0),(.091,.176,.112),blue,(0,0,i*18))
        ball(p,(i*.293,-.246,.018),(.086,.086,.095),pearl)
        box(p,(.127*i,-.357,.021),(.222,.232,.331),blue,.078)
        box(p,(.127*i,-.443,.021),(.223,.062,.337),rubber)
        cyl(p,(i*.046,-.108,.199),.024,.012,red if i==1 else blue,front)
    p=toy(6)
    ball(p,(0,.033,0),(.374,.375,.296),pink)
    ball(p,(0,-.336,0),(.417,.064,.314),pink)
    for j in range(9):
        a=j*2*pi/9
        ball(p,(.294*cos(a),-.333,.214*sin(a)),(.153,.066,.126),pink)
        ball(p,(.266*cos(a),-.199,.184*sin(a)),(.103,.198,.083),pink)
    sculpt(p)
    eyes(p,.132,.134,.269,.037,.085)
    line(p,[(-.19,.01,.256),(-.101,-.088,.273),(0,-.116,.273),(.105,-.091,.271),(.191,.01,.256)],.019,grip)
    p=toy(7)
    o=ball(p,(0,0,0),(.366,)*3,enamel,seg=64)
    o.data.materials.append(pearl)
    for f in o.data.polygons: f.material_index=int(f.center.z<0)
    cyl(p,(0,0,0),.369,.066,ink)
    for a,z,m in [(.133,.355,ink),(.092,.384,steel),(.067,.401,pearl)]: cyl(p,(0,0,z),a,.04,m,front)
    p=toy(8)
    for x in [-1,0,1]:
        for y in [-1,0,1]:
            for z in [-1,0,1]:
                v=(x,y,z)
                if not any(v): continue
                c=group('Cubie',p,tuple(a*.228 for a in v))
                box(c,(0,0,0),(.226,)*3,ink,.022)
                for k,pair in enumerate([(orange,blue),(pearl,yellow),(tile,red)]):
                    if v[k]:
                        pos=[0]*3
                        size=[.206]*3
                        size[k]=.021
                        pos[k]=v[k]*.109
                        box(c,pos,size,pair[v[k]>0],.01)
    p=toy(9)
    box(p,(0,-.072,0),(.924,.193,.49),sky,.084)
    box(p,(.047,.033,0),(.554,.231,.421),sky,.114)
    box(p,(.056,.082,0),(.464,.232,.411),visor,.105)
    box(p,(.07,.181,0),(.318,.061,.36),orange,.03)
    for i in [-1,1]:
        box(p,(-.447,-.081,i*.152),(.039,.065,.117),pearl)
        box(p,(0,-.072,i*.245),(.327,.124,.019),orange)
        label(p,(0,-.069,i*.257),'07',.124,pearl,(90,90-90*i,0))
        for j in [-1,1]:
            w=group('Wheel',p,(.292*j,-.112,i*.24))
            for a,z,m in [(.119,0,rubber),(.084,.048,chrome),(.066,.058,grip),(.032,.068,orange)]:
                cyl(w,(0,0,z*i),a,.105 if z==0 else .024,m,front,e=.022)
    for z in [-.144,.144]: box(p,(.392,.033,z),(.034,.184,.031),black)
    box(p,(.398,.128,0),(.137,.046,.561),orange)
    p=toy(10)
    ball(p,(0,-.118,0),(.251,.3,.229),leaf)
    ball(p,(0,-.113,.097),(.184,.257,.158),mint)
    ball(p,(0,.201,.052),(.321,.26,.281),leaf)
    ball(p,(0,.147,.241),(.267,.142,.165),leaf)
    eyes(p,.211,.265,.238,.037,.047)
    for i in [-1,1]:
        ball(p,(i*.134,.208,.38),(.019,)*3,ink)
        ball(p,(i*.182,-.318,.037),(.14,.149,.18),leaf)
        ball(p,(i*.223,-.073,.132),(.073,.082,.131),leaf)
    line(p,[(-.145,-.281,-.069),(-.272,-.286,-.214),(-.375,-.191,-.326)],.089,leaf)
    ball(p,(-.375,-.191,-.326),(.089,)*3,leaf)
    for j in range(5):
        ball(p,(0,.404-j*.126,-.076-.171*sin(j*.57)),(.065,.102,.106),mint)
    p=toy(11)
    box(p,(0,0,0),(.681,)*3,gold,.076)
    for r,pos in [(front,(0,0,.343)),((90,90,0),(.343,0,0)),((0,0,0),(0,.343,0))]:
        plaque=group('Relief',p,pos,r)
        label(plaque,(0,0,0),'?',.583,bronze,(0,0,0))
        label(plaque,(0,.009,.005),'?',.532,gold,(0,0,0))

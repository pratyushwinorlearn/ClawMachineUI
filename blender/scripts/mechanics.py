def mechanics():
    p=group("GANTRY_Z")
    for i in [-1,1]:
        x=2.089*i
        box(p,(x,6.163,0),(.188,.196,3.756),black)
        rod(p,(x,6.036,-1.875),(x,6.036,1.88),.044,chrome)
        for z in [-1.8,1.8]:
            box(p,(x,6.047,z),(.192,.167,.133),steel)
    bar=group("GANTRY_X",None,(0,0,-.14))
    box(bar,(0,6.214,0),(4.14,.096,.251),black)
    for i in [-1,1]:
        rod(bar,(-2.09,6.111,i*.145),(2.09,6.111,i*.145),.046,chrome)
        box(bar,(i*2.034,6.1,0),(.257,.274,.405),steel,.034)
        screw(bar,i*2.034,6.104,.209)
    c=group("CLAW_CARRIAGE",None,(.49,6.063,-.14))
    box(c,(0,.064,0),(.617,.198,.494),rubber,.037)
    box(c,(0,-.046,0),(.537,.085,.482),steel)
    for i in [-1,1]:
        box(c,(i*.178,-.153,0),(.056,.23,.366),black)
        screw(c,.218*i,0,.246)
    spool=group("SPOOL",c,(0,-.192,-.082))
    cyl(spool,(0,0,0),.077,.344,ink,side)
    for k in range(-5,6): ring(spool,(k*.023,0,0),.076,.011,rubber,side)
    for i in [-1,1]:
        cyl(spool,(.139*i,0,0),.107,.024,chrome,side)
        cyl(spool,(.214*i,0,0),.061,.047,steel,side,seg=6)
    cord=group('CLAW_CABLE',None,(.49,5.873,-.14))
    cyl(cord,(0,-.245,0),.024,.49,ink)
    head=group('CLAW_BASE',None,(.49,5.04,-.14))
    for a,h,y,m in [(.043,.151,.343,rubber),(.091,.071,.283,chrome),(.165,.067,.239,black),(.19,.148,.146,steel),(.213,.039,.071,chrome),(.178,.071,.021,black),(.103,.122,-.068,chrome),(.145,.041,-.143,steel)]:
        cyl(head,(0,y,0),a,h,m)
    for j in range(4): ring(head,(0,.114+.022*j,0),.19,.005,chrome)
    for j in range(12):
        a=j*pi/6
        ball(head,(.185*cos(a),.189,.185*sin(a)),(.014,)*3,ink,seg=12)
    for j in range(3):
        pivot=group('Clevis',head,r=(0,30+120*j,0))
        box(pivot,(.169,.009,0),(.126,.109,.148),steel)
        f=group('CLAW_FINGER_'+'ABC'[j],pivot,(.17,0,0),(0,0,39))
        for z in [-.054,.054]:
            box(f,(.16,-.24,z),(.089,.614,.038),chrome,.018,(0,0,33.69))
            box(f,(.199,-.507,z),(.249,.072,.046),steel,.018,(0,0,-15))
        rod(f,(.27,-.456,0),(.027,-.094,0),.032,black)
        for x,y in [(0,0),(.32,-.48),(.107,-.486)]:
            cyl(f,(x,y,0),.067,.156,steel,front)
            cyl(f,(x,y,0),.041,.176,chrome,front)
            cyl(f,(x,y,0),.021,.182,ink,front,seg=6)
        box(f,(.239,-.647,0),(.113,.414,.091),chrome,.025,(0,0,-25.86))
        box(f,(.054,-.87,0),(.281,.083,.104),chrome,.025,(0,0,24))
        rod(f,(.059,-.854,0),(-.067,-.917,0),.05,rubber)
        ball(f,(-.067,-.917,0),(.052,.052,.052),rubber,seg=20)
    return head

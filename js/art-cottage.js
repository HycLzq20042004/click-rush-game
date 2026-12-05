(function (root) {
  const art = root.BirdRush.art;
  const { paint, oval } = art;
  const ink="#514538", oak="#ad7951", gold="#c9a75f", cream="#fff1cb", moss="#638575", brick="#a05840";
  function box(c,x,y,w,h,fill,stroke=ink) {
    c.fillStyle=fill; c.fillRect(x,y,w,h);
    if (stroke) { c.strokeStyle=stroke; c.strokeRect(x,y,w,h); }
  }
  function room(c, bounds = { left:0, right:720, top:0, bottom:480 }) {
    const { left, right, top, bottom } = bounds, width = right-left;
    c.lineCap=c.lineJoin="round";
    box(c,left,top,width,263-top,"#ddd3b6",null);
    for (let x=24*Math.floor(left/24);x<right;x+=24) for(let y=4+27*Math.floor(top/27);y<235;y+=27) {
      c.save();c.translate(x+(y%2)*12,y);
      paint(c,"M0 5 Q-6 1 -5 -3 Q0 -2 0 2 Q2 -5 7 -5 Q6 0 0 5Z","#c6bd9f",null);c.restore();
    }
    box(c,left,208,width,55,"#88a194");box(c,left,207,width,6,"#a8b6a4");box(c,left,250,width,12,"#695c49");
    for(let x=54*Math.floor(left/54);x<right;x+=54) box(c,x,216,48,30,"#81998e","#718a7f");
    c.fillStyle="#bf9571";c.fillRect(left,262,width,bottom-262);
    for(let i=0;262+i*(18+i*2.3)<bottom;i++) {
      const y=262+i*(18+i*2.3);
      for(let x=-180+(i%2)*92+174*Math.floor(left/174);x<right;x+=174) {
        box(c,x,y,174,17+i*4.6,["#c69c77","#bd926d","#cba580"][Math.abs(Math.floor(x/174)+i)%3],"#a47d5c");
        c.strokeStyle="#ac8564";c.beginPath();c.moveTo(x+10,y+10);c.bezierCurveTo(x+60,y+5,x+78,y+15,x+147,y+8);c.stroke();
      }
    }
    box(c,left,0,width,15,"#946b4b",null);
    paint(c,"M0 0H720V14Q340 24 0 16Z","#946b4b");
    for(const x of [20,444,698]) box(c,x,12,12,195,"#ae855e","#8b6d50");
    // Recessed sash with layered hills, a linen curtain and a sunlit floor.
    box(c,101,43,194,150,"#9f7756");box(c,109,50,178,133,"#bfd6cd");
    oval(c,244,77,20,20,"#f6deb0");
    paint(c,"M110 139L149 97L173 116L192 87L242 132L266 115L286 130V182H110Z","#91a8a0",null);
    paint(c,"M110 153Q164 111 206 136T286 128V182H110Z","#8caa8a",null);
    paint(c,"M110 171Q191 130 286 155V182H110Z","#b1b888",null);
    box(c,195,50,5,133,"#f0dcb4");box(c,109,108,178,4,"#f0dcb4");box(c,95,184,207,9,"#a27b55");
    paint(c,"M95 41Q110 52 121 44Q114 83 106 113L117 167L97 173Z","#f6e8cc");
    paint(c,"M297 41Q282 51 272 45Q278 79 287 111L275 168L297 172Z","#f2dfbe");
    paint(c,"M103 113L113 111 M281 111L293 114",null,brick,3);
    paint(c,"M109 264L230 264L377 430L155 403Z","rgba(251,224,159,.28)",null);
    // Dappled light from the sash falls across the boards. The wash is baked into the room cache.
    paint(c,"M164 282L171 283L277 405L267 404Z M125 334L292 352L298 360L129 340Z","#b79b744d",null);
    // Paneled door and a peg rack, fixed architectural features.
    box(c,558,82,115,180,"#826247");box(c,566,90,99,164,"#b3865f");
    box(c,579,102,72,58,"#c59d75");box(c,579,173,72,67,"#ae805d");oval(c,649,164,4,4,gold);
    box(c,28,126,50,7,"#8a6447");box(c,27,194,55,7,"#8a6447");
    c.save();c.translate(49,163);c.rotate(-1.4);art.gun(c,root.BirdRush.config.weaponCatalog[0]);c.restore();
    paint(c,"M333 25Q354 48 375 27",null,"#75684c",1.2);
    let grain = 91;
    function noise() { grain = (Math.imul(grain,1664525)+1013904223)>>>0; return grain/4294967296; }
    c.fillStyle="#71563917";
    for(let i=0;i<4200;i++) { const x=noise()*720,y=noise()*480; c.fillRect(x,y,noise()*1.7+.3,.65); }
    for(const [x,y] of [[64,278],[387,337],[585,406],[146,453]]) {
      c.save();c.translate(x,y);paint(c,"M-16 1Q-6 -3 0 -2Q8 -3 15 1Q6 4 0 3Q-8 4 -16 1Z",null,"#97754f88",.8);
      paint(c,"M-7 1q6 -2 13 0",null,"#9d775666",.7);c.restore();
    }
  }
  function furniture(c,id,x,y,w,h) {
    c.save();c.translate(x+w/2,y+h*.53);c.scale(w/66,h/56);c.lineWidth=1.3;c.lineJoin=c.lineCap="round";
    switch(id) {
      case "hearth-rug":
        for(const [rx,ry,color] of [[31,17,"#ad694f"],[27,14,"#e4c691"],[22,11,"#788e7a"],[17,8,"#ca9266"],[12,5,"#e1c897"]]) oval(c,0,3,rx,ry,color);
        break;
      case "tea-table": case "bench": case "stool":
        paint(c,"M-23 2L-20 20H-16L-15 1 M18 1L20 20H24L24 1",oak);
        paint(c,"M-29 -4L-20 -12H21L30 -4V2H-29Z",oak);
        if(id==="tea-table") { oval(c,-3,-10,8,6,"#e8dfbe");paint(c,"M3 -12Q15 -20 9 -9L3 -6 M-9 -10L-17 -15L-11 -5",cream);oval(c,16,-7,4,3,moss); }
        if(id==="bench") box(c,-25,-22,49,11,"#a77d55");break;
      case "fern": case "herbs":
        if(id==="fern") paint(c,"M-12 6H12L8 22H-8Z","#be805d");
        for(let i=-2;i<=2;i++){c.save();c.translate(0,7);c.rotate(i*.38);paint(c,"M0 1Q-9 -10 -4 -25Q4 -20 4 -12Q6 -8 0 1Z",i%2?moss:"#8da671");paint(c,"M0 0L-3 -20",null,"#c7cb9b",.8);c.restore();}
        if(id==="herbs") paint(c,"M-5 8L6 6",null,brick,3);break;
      case "dog-bed":
        oval(c,0,7,30,13,"#89694d");oval(c,0,3,29,12,"#c99f6c");oval(c,0,1,25,8,"#8b9d90");
        for(let i=-21;i<=22;i+=7)paint(c,"M"+i+" 9l3 5",null,"#876a4e");break;
      case "bookcase":
        box(c,-26,-25,52,48,oak);box(c,-22,-21,44,39,"#70634d");
        for(let row=0;row<2;row++){for(let i=0;i<6;i++)box(c,-20+i*7,-18+row*21+(i%3),5,13-(i%3),[brick,moss,cream][i%3]);box(c,-24,-4+row*21,48,3,oak);}
        break;
      case "hearth":
        box(c,-26,-21,52,43,"#a89a83");box(c,-18,-9,36,30,"#5e564a");box(c,-30,-24,60,5,oak);
        paint(c,"M-13 16Q-17 10 -9 2L-6 8L2 -6L5 3L10 -1Q19 12 11 17Z","#ce8054");paint(c,"M-4 16Q-6 10 2 4Q1 11 6 15Z","#eed494");break;
      case "landscape":
        box(c,-29,-20,58,39,oak);box(c,-25,-16,50,31,"#d2ddc6");oval(c,13,-8,5,5,"#efd292");
        paint(c,"M-24 11L-11 -8L4 7L12 0L24 9V14H-24Z",moss);break;
      case "lantern":
        paint(c,"M-6 -16Q0 -28 6 -16 M-10 -12L-7 -17H7L11 -12Z",gold);paint(c,"M-10 -10H10L8 14H-8Z","#f2d69b");paint(c,"M0 -10V14 M-11 16H11",null,ink,2);break;
      case "trophies":
        box(c,-28,15,56,5,oak);for(const i of [-13,12]){c.save();c.translate(i,0);paint(c,"M-8 -12H8Q7 1 2 3V10L7 13H-7L-2 10V3Q-8 0 -8 -12Z",gold);c.restore();}break;
      case "clock":
        oval(c,0,0,23,23,oak);oval(c,0,0,18,18,cream);paint(c,"M-8 -6L0 0L3 -12",null,ink,2);break;
      case "quilt":
        box(c,-24,-23,48,46,cream);for(let i=0;i<3;i++)for(let j=0;j<3;j++){c.save();c.translate(-16+16*i,-15+j*15);paint(c,"M0 -7L7 0L0 7L-7 0Z",(i+j)%2?moss:brick);c.restore();}break;
    }
    c.restore();
  }
  Object.assign(art,{ cottageRoom:room, furniture });
})(globalThis);

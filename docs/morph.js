// Corresponding feature positions in original image pixels, before square cropping.
// Index by round so a new set of photographs never borrows another round's fit.
const fits=[[
 [ [320,399],[452,346],[550,362],[732,337],[839,300],[961,332],
   [413,531],[488,522],[559,530],[776,510],[844,487],[910,478],
   [658,515],[600,680],[687,676],[765,651],
   [555,777],[672,762],[821,718],[683,826],[688,847],
   [284,574],[410,880],[688,1013],[959,837],[1015,499],[643,165] ],
 [ [131,278],[200,252],[264,263],[351,247],[420,236],[483,257],
   [176,324],[220,316],[258,323],[366,308],[405,294],[449,293],
   [315,314],[280,412],[329,415],[372,402],
   [253,478],[333,465],[415,452],[340,487],[341,503],
   [104,353],[176,515],[344,608],[495,500],[526,315],[300,107] ],
 [ [151,229],[189,214],[234,213],[277,201],[304,185],[320,184],
   [174,243],[211,234],[230,235],[276,222],[301,206],[319,199],
   [257,232],[233,289],[280,285],[302,276],
   [208,326],[260,316],[317,292],[266,335],[271,346],
   [106,269],[171,349],[278,406],[332,308],[333,221],[211,110] ]
]]

// Fit a smooth field to the feature correspondences. Coordinates of the
// reference grid are halfway between the two faces, keeping distortion symmetric.
function faceGrid(mix,source,marks,side){
 const normalize=(points,img)=>points.map(([x,y])=>[x/img.naturalWidth,(y-(img.naturalHeight-img.naturalWidth)/2)/img.naturalWidth])
 const a=normalize(marks[0],mix),b=normalize(marks[side+1],source)
 const pins=a.map(([x,y],i)=>[(x+b[i][0])/2,(y+b[i][1])/2,b[i][0]-x,b[i][1]-y])
 for(let j=0;j<12;j++){
  const v=j/12
  pins.push([v,0,0,0],[1,v,0,0],[1-v,1,0,0],[0,1-v,0,0])
 }
 const weight=(x,y,p)=>1/Math.sqrt(.006+(x-p[0])**2+(y-p[1])**2)
 const n=pins.length
 const matrix=pins.map(([x,y,dx,dy],i)=>[...pins.map((p,j)=>weight(x,y,p)+(i===j ? .18 : 0)),dx,dy])
 // Positive definite kernel with regularization to soften nearby control points.
 for(let i=0;i<n;i++){
  const pivot=matrix[i][i]
  for(let j=i;j<n+2;j++)matrix[i][j]/=pivot
  for(let k=0;k<n;k++){
   if(k===i)continue
   const f=matrix[k][i]
   for(let j=i;j<n+2;j++)matrix[k][j]-=f*matrix[i][j]
  }
 }
 const vertices=[],indices=[],steps=64
 for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){
  const x=i/steps,y=j/steps
  let dx=0,dy=0
  for(let k=0;k<n;k++){
   const w=weight(x,y,pins[k])
   dx+=matrix[k][n]*w;dy+=matrix[k][n+1]*w
  }
  const edge=Math.min(1,12*Math.min(x,y,1-x,1-y))*.5
  vertices.push(x-dx*edge,y-dy*edge,x+dx*edge,y+dy*edge)
  if(i<steps&&j<steps){
   const m=j*(steps+1)+i
   indices.push(m,m+1,m+steps+1,m+1,m+steps+2,m+steps+1)
  }
 }
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
}

function makeMorph(face,mix,source,marks,side){
 if(!marks)return null
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=Math.min(1080,mix.naturalWidth,Math.max(640,Math.ceil(Math.min(innerWidth,innerHeight)*devicePixelRatio)))
 canvas.hidden=true
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false})
 if(!gl)return null
 const program=gl.createProgram()
 function shader(type,code){
  const obj=gl.createShader(type)
  gl.shaderSource(obj,code);gl.compileShader(obj)
  if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj))
  gl.attachShader(program,obj)
  gl.deleteShader(obj)
 }
 shader(gl.VERTEX_SHADER,`
 attribute vec4 coords;
 varying vec4 uv;
 uniform float shape,turn;
 void main(){
  uv=coords;
  vec2 p=mix(coords.xy,coords.zw,shape);
  vec2 d=p-vec2(.51,.51);
  float depth=.072*exp(-dot(d,d)*11.)+.032*exp(-dot(d,d)*125.);
  float w=1.-depth*abs(turn);
  p.x+=turn*depth;
  gl_Position=vec4((p-.5)*vec2(2.,-2.),0.,w);
 }`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec4 uv;
 uniform sampler2D original,portrait;
 uniform float blend,turn;
 void main(){
  vec3 a=texture2D(original,uv.xy).rgb;
  vec3 b=texture2D(portrait,uv.zw).rgb;
  float progress=smoothstep(.0,1.,blend+.18*sin(3.14159*blend)*(.5-uv.y));
  vec3 color=sqrt(mix(a*a,b*b,progress));
  color*=1.+turn*(uv.x-.5)*.26;
  gl_FragColor=vec4(color,1.);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const mesh=faceGrid(mix,source,marks,side)
 for(const [target,data] of [[gl.ARRAY_BUFFER,mesh.vertices],[gl.ELEMENT_ARRAY_BUFFER,mesh.indices]]){
  gl.bindBuffer(target,gl.createBuffer())
  gl.bufferData(target,data,gl.STATIC_DRAW)
 }
 const loc=gl.getAttribLocation(program,'coords')
 gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,0,0)
 const uniform=name=>gl.getUniformLocation(program,name)
 for(const [i,image] of [mix,source].entries()){
  const crop=document.createElement('canvas')
  const size=crop.width=crop.height=image.naturalWidth
  crop.getContext('2d').drawImage(image,0,(size-image.naturalHeight)/2)
  gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,crop)
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.uniform1i(uniform(i?'portrait':'original'),i)
 }
 const shape=uniform('shape'),blend=uniform('blend'),turn=uniform('turn')
 face.append(canvas)
 return {
  draw(t,amount,angle){
   canvas.hidden=t<=0||amount>=1||gl.isContextLost()
   if(canvas.hidden)return
   gl.uniform1f(shape,amount);gl.uniform1f(blend,t);gl.uniform1f(turn,angle)
   gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0)
  },
  lost(){return gl.isContextLost()},
  dispose(){gl.getExtension('WEBGL_lose_context')?.loseContext()}
 }
}

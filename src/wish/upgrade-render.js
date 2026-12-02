// Install the renderer supplied by boat-look in the existing draw loop.
TW.register=(name,renderer)=>{
  if(name==='boatLook')TW.upgradeVisual={init(){
    const mesh=TW.glx.mesh,gl=TW.gl;
    TW.glx.mesh=spec=>{
      const m=mesh(spec);
      if(spec.indices){gl.bindVertexArray(m.vao);m.ibo=gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);gl.bindVertexArray(null);}
      return m;
    };
    try{renderer.init();}finally{TW.glx.mesh=mesh;}
  },update:renderer.update,draw:renderer.render};
};
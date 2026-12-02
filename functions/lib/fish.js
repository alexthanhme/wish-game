// Species weight ranges in kilograms. test-scores checks parity with src/data/fish.js.
export const ranges=new Map([["ca-nuc",[0.2,0.6]],["ca-com",[0.006,0.025]],["ca-bac-ma",[0.15,0.55]],["ca-thu",[2,9]],["ca-bop",[3,14]],["ca-vang",[0.8,2.4]],["ca-moi",[0.04,0.22]],["ca-doi",[0.15,1.6]],["ca-trich",[0.08,0.5]],["ca-chim",[0.25,2]],["ca-phen",[0.08,0.65]],["ca-mu",[1,8]],["ca-hong",[0.7,5]],["ca-noc",[0.25,1.4]],["ca-duoi",[1.8,11]],["ca-co",[6,28]],["ca-ngua",[0.015,0.08]],["ca-buom",[0.06,0.32]],["muc-ong",[0.2,1.2]],["bach-tuoc",[0.8,4.8]],["ca-den-long",[1.2,7.5]],["hac-ngu",[38,120]],["cua-bien",[0.45,1.8]],["luon-bien",[1.2,6.5]],["ca-kiem-anh-kim",[60,250]],["ca-mat-trang",[50,250]]]);

export const legendLengths=new Map([['hac-ngu',[210,340]],['ca-kiem-anh-kim',[165,310]]]);
export function validLength(fish,grams,cm){
  const limits=legendLengths.get(fish);
  if(!limits || !Number.isSafeInteger(cm))return false;
  const [short,long]=limits,[lo,hi]=ranges.get(fish);
  const bound=(g,factor)=>{
    const fraction=(Math.cbrt(g/1000)-Math.cbrt(lo))/(Math.cbrt(hi)-Math.cbrt(lo));
    const base=Math.round(10*(short+(long-short)*fraction))/10;
    return Math.min(long,Math.max(short,Math.round(base*factor)));
  };
  return cm>=bound(grams-.5,.95) && cm<=bound(grams+.5,1.05);
}

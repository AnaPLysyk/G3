export const FORMAS_3D=['cubo','esfera','anel','octaedro','cone','cilindro','dodecaedro'] as const
export type Forma3D=typeof FORMAS_3D[number]
export interface ConfigCena3D{forma:Forma3D;cor:string;quantidade:number;metal:number;rugosidade:number;velocidade:number;inclinacao:number;giro:number;luz:number;distancia:number;interativo:boolean}
const limitar=(v:unknown,min:number,max:number,padrao:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):padrao
export function normalizarCena3D(v:Partial<ConfigCena3D>|undefined):ConfigCena3D{
 return {forma:FORMAS_3D.includes(v?.forma as Forma3D)?v!.forma!:'cubo',cor:/^#[0-9a-f]{6}$/i.test(v?.cor??'')?v!.cor!:'#005862',quantidade:Math.round(limitar(v?.quantidade,1,5,1)),metal:limitar(v?.metal,0,100,35),rugosidade:limitar(v?.rugosidade,0,100,35),velocidade:limitar(v?.velocidade,0,100,20),inclinacao:limitar(v?.inclinacao,-180,180,20),giro:limitar(v?.giro,-180,180,35),luz:limitar(v?.luz,10,100,70),distancia:limitar(v?.distancia,4,12,6),interativo:v?.interativo!==false}
}

import type {AparenciaDoSite} from '../../compartilhado/modelo-site'
import type {ConfigDeFragmentos} from '../../compartilhado/fragmentos-metalicos'

type Cursor=NonNullable<AparenciaDoSite['cursorDoSite']>
const cursores=[['padrao','Padrão','↖'],['mira','Mira','⊕'],['precisao','Precisão','+'],['circular','Circular','◯'],['diamante','Diamante','◇']] as const
const reacoes=[['repulsao','Afastar'],['atracao','Atrair'],['esticar','Esticar'],['orbitar','Orbitar'],['nenhum','Sem reação']] as const
export function SeletorDeCursor({valor,aoMudar}:{valor:Cursor;aoMudar:(v:Cursor)=>void}){
 return <div className="editor-interacoes"><div className="editor-cartoes-opcoes" role="group" aria-label="Estilo do cursor">{cursores.map(([id,nome,simbolo])=><button type="button" key={id} aria-pressed={valor===id} onClick={()=>aoMudar(id)}><span aria-hidden="true" className="cursor-amostra" data-cursor-amostra={id}>{simbolo}</span>{nome}</button>)}</div><small className="dica">Passe o mouse sobre as amostras para experimentar. Links, campos e botões mantêm os cursores próprios para facilitar o uso.</small></div>
}
export function ReacaoDasParticulas({valor,aoMudar}:{valor:ConfigDeFragmentos['comportamento'];aoMudar:(v:ConfigDeFragmentos['comportamento'])=>void}){
 return <div className="editor-interacoes"><h4>Reação ao cursor</h4><div className="editor-cartoes-opcoes" role="group" aria-label="Reação das partículas">{reacoes.map(([id,nome])=><button type="button" key={id} aria-pressed={valor===id} onClick={()=>aoMudar(id)}><span className="particula-amostra" data-reacao={id} aria-hidden="true"><b>↖</b>{Array.from({length:6},(_,i)=><i key={i} style={{'--angulo':i*60+'deg'} as React.CSSProperties}/>)}</span>{nome}</button>)}</div></div>
}

// Trabalho com aplicativo: ganhos por dia, custos, peças trocadas, planejamento e resumo por ano.
// Dados (dentro de config, que as regras do Firestore já liberam):
//   config/trab-AAAA-MM  {dias:{id:{d,a,u,g,h,k,o}}, custos:{id:{d,n,c,v,o}}, fora}
//     a = 99, u = Uber, g = gorjeta ou por fora, h = horas (decimal), k = km, o = observação; fora = não conta no resumo do ano
//   config/trabalho      {pecas:{id:{d,n,km,v,o}}, plano:{0..6:{ini,int,vol,fim,meta}}, faixas:[{n,v}], gas:{litro,km}}
// Apagar = x:true. O index.html passa as funções comuns em A.
export function criaTrabalho(A) {
  const { $, esc, brl, num, vtxt, hoje, dt, addDias, addM, nomeMes, curto, uid, vivos, soma, grava, toast, abre, botoes, lista, vazio, cap, MES, SEM, ORD } = A;
  const PAG = { trabalho: 'Trabalho', custos: 'Custos', pecas: 'Troca de peças', plano: 'Planejamento', anos: 'Resumo por ano' };
  const APPS = [['a', '99'], ['u', 'Uber'], ['g', 'Gorjeta ou por fora']];
  const TIPOS = ['Combustível', 'Passes dos apps', 'Manutenção', 'Outros'];
  let T = {}, G = {}, mes = hoje().slice(0, 7), filtro = '';

  const pagina = () => Object.hasOwn(PAG, location.hash.slice(1)) ? location.hash.slice(1) : '';
  const le = config => {
    T = {}; G = config.trabalho || {};
    for (const [k, v] of Object.entries(config)) if (/^trab-\d{4}-\d{2}$/.test(k)) T[k.slice(5)] = v;
  };

  /* ---------- contas ---------- */
  const kmf = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  const km = v => kmf.format(v) + ' km';
  const dec = v => kmf.format(v);
  const tempo = h => { const m = Math.round(h * 60); return Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : ''); };
  const ganho = e => (+e.a || 0) + (+e.u || 0) + (+e.g || 0);
  const total = (L, c) => L.reduce((s, e) => s + (+e[c] || 0), 0);
  const palpite = n => /gasolina|[aá]lcool|etanol|combust/i.test(n) ? TIPOS[0] : /^passe/i.test(n) ? TIPOS[1]
    : /[oó]leo|kit|pneu|pastilha|farol|motor|retrovisor|corrente|bateria|buj|embreagem|vela|filtro|freio|manuten|oring|guid[aã]o/i.test(n) ? TIPOS[2] : TIPOS[3];
  function conta(m) {
    const D = vivos(T[m]?.dias), C = vivos(T[m]?.custos);
    const bruto = D.reduce((s, e) => s + ganho(e), 0), custo = soma(C), h = total(D, 'h'), k = total(D, 'k');
    const vkm = k ? bruto / k : null, ckm = k ? custo / k : null;
    return { m, D, C, bruto, custo, liq: bruto - custo, h, d8: h / 8, km: k, dias: new Set(D.map(e => e.d)).size,
      vh: h ? bruto / h : null, vkm, ckm, kml: k ? vkm - ckm : null, pct: bruto ? custo / bruto : null, tem: D.length + C.length > 0 };
  }
  const mesesT = () => Object.keys(T).filter(m => conta(m).tem).sort();
  const nz = (v, f) => v == null ? '–' : f(v);
  const porc = v => Math.round(v * 100) + '%';

  /* ---------- telas ---------- */
  const seta = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="';
  const ICO = { custos: 'M10 4v12M5 11l5 5 5-5', anos: 'M4 16V9M10 16V4M16 16v-5', plano: 'M3 5h14v12H3zM3 9h14M7 3v4M13 3v4', pecas: 'M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6M10 2v3M10 15v3M2 10h3M15 10h3' };
  const cartao = (h, n, v) => `<a href="#${h}">${seta}${ICO[h]}"/></svg><small>${n}</small>${v}</a>`;
  const dado = (n, v) => `<li class="row dado"><span class="t">${n}</span><span class="v">${v}</span></li>`;
  const item = (acao, n, sub, v) => `<li class="row"><button class="t" data-w="${esc(acao)}">${esc(n)}${sub ? `<small>${esc(sub)}</small>` : ''}</button><span class="v ed">${v}</span></li>`;
  const barra = (n, v, de, extra, at) => `<${at ? `button ${at}` : 'div'} class="cat"><span><b style="font-weight:600">${esc(n)}</b><em><b>${brl(v)}</b> ${extra}</em></span><div class="bar"><i style="width:${de > 0 ? Math.max(0, Math.min(100, v / de * 100)) : 0}%"></i></div></${at ? 'button' : 'div'}>`;
  const nomeDia = d => cap(SEM[dt(d).getDay()].slice(0, 3)) + ', ' + curto(d);
  const navMes = () => {
    const ks = mesesT(), h = hoje().slice(0, 7);
    return `<div class="mes"><button data-w="vai:-1" aria-label="Mês anterior" ${!ks.length || mes <= ks[0] ? 'disabled' : ''}>‹</button><div>${nomeMes(mes)}</div><button data-w="vai:1" aria-label="Próximo mês" ${mes >= h ? 'disabled' : ''}>›</button></div>`;
  };
  const volta = '<a class="volta" href="#trabalho">← Trabalho</a>';

  // Planejamento: horas de um dia = (intervalo − início) + (final − volta). Sem intervalo, final − início.
  const min = s => s ? +s.slice(0, 2) * 60 + +s.slice(3) : null;
  const vao = (a, b) => a == null || b == null ? 0 : (b - a + 1440) % 1440;
  const horasDia = p => !p ? 0 : (p.int && p.vol ? vao(min(p.ini), min(p.int)) + vao(min(p.vol), min(p.fim)) : vao(min(p.ini), min(p.fim))) / 60;
  const plano = () => ORD.map(d => ({ d, ...(G.plano?.[d] || {}) })).map(p => ({ ...p, h: horasDia(p) }));
  function semana() {
    const alvo = soma(plano().map(p => ({ v: p.meta })));
    if (!alvo) return '';
    const h = hoje(), seg = addDias(h, -((dt(h).getDay() + 6) % 7)), dom = addDias(seg, 6);
    const feito = [...new Set([seg.slice(0, 7), dom.slice(0, 7)])].flatMap(m => vivos(T[m]?.dias)).filter(e => e.d >= seg && e.d <= dom).reduce((s, e) => s + ganho(e), 0);
    const p = plano().find(p => p.d === dt(h).getDay());
    return `<h2>Meta da semana</h2>${barra(feito >= alvo ? 'Meta batida' : 'Faltam ' + brl(alvo - feito), feito, alvo, 'de ' + brl(alvo))}<p class="hint">${p?.meta ? `Hoje a meta é ${brl(+p.meta)}${p.h ? `, em ${tempo(p.h)}` : ''}.` : 'Hoje não há meta.'}</p>`;
  }
  // A receita "Moto" de Finanças é o líquido do mês. Só muda quando a pessoa toca no botão.
  const motos = () => vivos(A.estado().meses[mes]?.rec).filter(e => /^moto$/i.test((e.n || '').trim()));
  function ligaFin(c) {
    const { okM, meses } = A.estado(), L = okM ? motos() : [];
    if (!c.tem || !okM || !meses[mes] || L.length > 1) return '';
    const v = L[0]?.v, igual = v != null && Math.abs(v - c.liq) < .005;
    return `<h2>Em Finanças</h2><div class="row"><span class="t">Receita Moto<small>${v == null ? 'Ainda não lançada neste mês' : igual ? 'Igual ao líquido do mês' : `O líquido do mês é ${esc(brl(c.liq))}`}</small></span>${v == null ? '' : `<span class="v">${brl(v)}</span>`}${igual ? '' : `<button class="link" data-w="fin">${v == null ? 'Lançar' : 'Atualizar'}</button>`}</div>`;
  }

  const TELA = {
    trabalho() {
      const c = conta(mes), ks = mesesT(), ano = hoje().slice(0, 4);
      const topo = `${navMes()}<div>Líquido do mês</div><div class="big ${c.liq < -.004 ? 'neg' : c.liq > .004 ? 'pos' : ''}">${brl(c.liq)}</div><p>Bruto ${brl(c.bruto)}, ${c.C.length ? 'custos ' + brl(c.custo) : 'sem custos lançados'}</p>`;
      const liqAno = ks.filter(m => m.startsWith(ano) && !T[m].fora).reduce((s, m) => s + conta(m).liq, 0);
      const alvo = soma(plano().map(p => ({ v: p.meta }))), P = vivos(G.pecas).sort((a, b) => b.d.localeCompare(a.d));
      let H = `<div class="campos quatro">${cartao('custos', 'Custos do mês', brl(c.custo))}${cartao('anos', 'Líquido de ' + ano, brl(liqAno))}${cartao('plano', 'Meta por semana', alvo ? brl(alvo) : 'Definir')}${cartao('pecas', 'Última peça', P[0] ? curto(P[0].d) : 'Registrar')}</div>`;
      if (!ks.length) H += `<div class="box"><p>Lance o primeiro dia de trabalho no botão abaixo, ou importe um arquivo com o que você já tem.</p><button class="pri" data-w="importa">Importar arquivo</button></div>`;
      if (mes === hoje().slice(0, 7)) H += semana();
      if (c.D.length) {
        H += `<h2>Desempenho</h2><ul>${dado('Valor por hora', nz(c.vh, brl))}${dado('Valor por km', nz(c.vkm, brl))}${dado('Custo por km', nz(c.ckm, brl))}${dado('Km líquido', nz(c.kml, brl))}${dado('Custo sobre o bruto', nz(c.pct, porc))}${dado('Dias trabalhados', c.dias)}${dado('Horas', c.h ? `${tempo(c.h)} (${dec(c.d8)} dias de 8h)` : '–')}${dado('Km rodados', c.km ? km(c.km) : '–')}</ul>`;
        H += `<h2>Por aplicativo</h2>${APPS.map(([k, n]) => [n, total(c.D, k)]).filter(([, v]) => v).map(([n, v]) => barra(n, v, c.bruto, porc(v / c.bruto))).join('')}`;
      }
      if (ks.length) H += `<h2>Dias</h2><ul>${c.D.sort((a, b) => b.d.localeCompare(a.d)).map(e => item('dia:' + e.id, nomeDia(e.d), [e.h ? tempo(e.h) : '', e.k ? km(e.k) : '', e.h ? brl(ganho(e) / e.h) + '/h' : ''].filter(Boolean).join(' · ') + (e.o ? '. ' + e.o : ''), brl(ganho(e)))).join('') || vazio('Nenhum dia lançado neste mês.')}</ul>`;
      H += ligaFin(c);
      if (c.tem) H += `<label class="row" style="margin-top:20px"><span class="t">Contar no resumo do ano<small>Desligue se o mês não foi trabalhado inteiro</small></span><input type="checkbox" role="switch" class="sw" id="wfora" ${T[mes]?.fora ? '' : 'checked'}></label>`;
      return [topo, H];
    },
    custos() {
      const c = conta(mes), cs = TIPOS.map(t => [t, soma(c.C.filter(e => e.c === t))]).filter(([, v]) => v);
      if (filtro && !cs.some(([t]) => t === filtro)) filtro = '';
      const L = c.C.filter(e => !filtro || e.c === filtro).sort((a, b) => b.d.localeCompare(a.d));
      return [`${volta}<h1>Custos</h1>${navMes()}<div class="big">${brl(c.custo)}</div>${c.pct == null ? '' : `<p>${porc(c.pct)} do bruto do mês</p>`}`,
        `${cs.length ? `<h2>Por tipo</h2>${cs.map(([t, v]) => barra(t, v, c.custo, porc(v / c.custo), `data-w="tipo:${t}" aria-pressed="${filtro === t}"`)).join('')}` : ''}<h2>Lançamentos${filtro ? '<button data-w="tipo:">Ver todos</button>' : ''}</h2><ul>${L.map(e => item('custo:' + e.id, e.n, [curto(e.d), e.o].filter(Boolean).join(' · '), brl(+e.v))).join('') || vazio('Nenhum custo neste mês.')}</ul>`];
    },
    pecas() {
      const L = vivos(G.pecas).sort((a, b) => b.d.localeCompare(a.d) || b.km - a.km), visto = {};
      const linhas = L.map((e, i) => {
        const k = e.n.trim().toLowerCase(), ant = L.slice(i + 1).find(o => o.n.trim().toLowerCase() === k), s = [curto(e.d), e.km ? km(e.km) : ''];
        if (ant && e.km && ant.km) s.push(`${km(e.km - ant.km)} depois da anterior`);
        if (!visto[k]) { const r = Object.keys(T).filter(m => m >= e.d.slice(0, 7)).flatMap(m => vivos(T[m].dias)).filter(d => d.d > e.d).reduce((s, d) => s + (+d.k || 0), 0); if (r) s.push(`${km(r)} de trabalho desde então`); }
        visto[k] = 1;
        return item('peca:' + e.id, e.n, s.filter(Boolean).join(' · ') + (e.o ? '. ' + e.o : ''), e.v ? brl(+e.v) : '');
      }).join('');
      return [`${volta}<h1>Troca de peças</h1>`, `<p class="hint" style="margin-top:18px">Serve para acompanhar a quilometragem. Estes valores não entram na conta do mês, porque a compra é lançada em Custos.</p><ul>${linhas || vazio('Nenhuma troca registrada.')}</ul>`];
    },
    plano() {
      const P = plano(), h = P.reduce((s, p) => s + p.h, 0), alvo = soma(P.map(p => ({ v: p.meta }))), F = G.faixas || [], g = G.gas || {};
      const cheio = mesesT().filter(m => m < hoje().slice(0, 7) && conta(m).km).pop(), ckm = g.litro && g.km ? g.litro / g.km : 0;
      const horario = p => !p.ini ? '' : p.int && p.vol ? `${p.ini} às ${p.int} e ${p.vol} às ${p.fim}` : `${p.ini} às ${p.fim}`;
      return [`${volta}<h1>Planejamento</h1><p>${h ? tempo(h) + ' por semana' : 'Monte sua semana de trabalho'}${alvo ? `, meta de ${brl(alvo)}` : ''}</p>`,
        `<h2>Semana</h2><ul>${P.map(p => item('plano:' + p.d, cap(SEM[p.d]), [horario(p), p.h ? tempo(p.h) : '', p.meta && p.h ? brl(p.meta / p.h) + '/h' : ''].filter(Boolean).join(' · ') || 'Folga', p.meta ? brl(+p.meta) : '')).join('')}</ul>
        <h2>Metas por hora<button data-w="faixas">${F.length ? 'Ajustar' : 'Definir'}</button></h2>${F.length ? `<table><thead><tr><th>Valor por hora</th><th>Semana</th><th>Mês</th></tr></thead><tbody>${F.map(f => `<tr><th>${esc(f.n)}<small>${brl(f.v)}</small></th><td>${brl(f.v * h)}</td><td>${brl(f.v * h * 4)}</td></tr>`).join('')}</tbody></table><p class="hint" style="margin-top:8px">Para as ${tempo(h)} da semana. O mês conta 4 semanas.</p>` : '<p class="hint">Diga quanto por hora é ruim, razoável, bom e ótimo para ver quanto isso dá na semana e no mês.</p>'}
        <h2>Gasolina<button data-w="gas">${ckm ? 'Ajustar' : 'Definir'}</button></h2>${ckm ? `<ul>${dado('Preço do litro', brl(+g.litro))}${dado('Consumo', dec(g.km) + ' km por litro')}${dado('Gasolina por km', brl(ckm))}${cheio ? dado(`Previsão com os km de ${nomeMes(cheio).split(' ')[0].toLowerCase()}`, brl(ckm * conta(cheio).km)) : ''}</ul>` : '<p class="hint">Com o preço do litro e o consumo da moto, o app calcula a gasolina por km.</p>'}`];
    },
    anos() {
      const ks = mesesT(), anos = [...new Set(ks.map(m => m.slice(0, 4)))].reverse();
      const tab = a => {
        const M = ks.filter(m => m.startsWith(a)).map(conta), S = M.filter(c => !T[c.m].fora), cc = S.some(c => c.C.length);
        const som = k => S.reduce((s, c) => s + c[k], 0), med = k => { const v = S.map(c => c[k]).filter(v => v != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
        const li = (n, k, f, somar = 1, vale = 1) => `<tr><th>${n}</th><td>${somar && vale ? f(som(k)) : ''}</td><td>${vale ? nz(med(k), f) : '–'}</td></tr>`;
        const fora = M.filter(c => T[c.m].fora).map(c => MES[+c.m.slice(5) - 1]), temH = som('h') > 0, temK = som('km') > 0;
        return `${S.length ? `<table><thead><tr><th></th><th>Soma</th><th>Média por mês</th></tr></thead><tbody>${li('Bruto', 'bruto', brl)}${li('Custos', 'custo', brl, 1, cc)}${li('Líquido', 'liq', brl, 1, cc)}${li('Dias de 8h', 'd8', dec, 1, temH)}${li('Horas', 'h', dec, 1, temH)}${li('Km rodados', 'km', dec, 1, temK)}${li('Valor por hora', 'vh', brl, 0)}${li('Valor por km', 'vkm', brl, 0)}${li('Custo por km', 'ckm', brl, 0, cc)}${li('Km líquido', 'kml', brl, 0, cc)}${li('Custo sobre o bruto', 'pct', porc, 0, cc)}</tbody></table>` : ''}${fora.length ? `<p class="hint" style="margin-top:8px">Fora da soma e da média: ${fora.join(', ')}.</p>` : ''}
        <ul>${M.reverse().map(c => item('mes:' + c.m, cap(MES[+c.m.slice(5) - 1]), [nz(c.vh, v => brl(v) + '/h'), nz(c.vkm, v => brl(v) + '/km')].filter(t => t !== '–').join(' · ') || 'Bruto, sem horas nem km', brl(c.liq))).join('')}</ul>`;
      };
      return [`${volta}<h1>Resumo por ano</h1>`, anos.map((a, i) => i ? `<details ${abertos.has(a) ? 'open' : ''} data-ano="${a}"><summary>${a}</summary>${tab(a)}</details>` : `<h2>${a}</h2>${tab(a)}`).join('') || vazio('Nenhum mês lançado.')];
    }
  };
  const abertos = new Set();
  const BOTAO = { trabalho: ['Lançar dia', () => abre('wdia')], custos: ['Lançar custo', () => abre('wcusto')], pecas: ['Registrar troca', () => abre('wpeca')] };
  function render() {
    const p = pagina(), { okK, erro } = A.estado();
    $('trab').hidden = !BOTAO[p];
    if (BOTAO[p]) $('bDia').textContent = BOTAO[p][0];
    $('bCusto').hidden = p !== 'trabalho';
    const [t, c] = okK ? TELA[p]() : [`<h1>${PAG[p]}</h1><p>${esc(erro || 'Carregando…')}</p>`, ''];
    $('wtopo').innerHTML = t; $('wcorpo').innerHTML = c;
  }

  /* ---------- gravação ---------- */
  const doc = m => 'config/trab-' + m;
  function tira(path, tipo, id, msg) {
    grava(path, 'update', { [tipo]: { [id]: { x: true } } });
    toast(msg, () => grava(path, 'update', { [tipo]: { [id]: { x: false } } }));
  }
  // Se a data mudou de mês, o lançamento passa para o documento do mês novo.
  function salva(tipo, id, de, v) {
    const m = v.d.slice(0, 7);
    grava(doc(m), 'update', { [tipo]: { [id || uid()]: { ...v, x: false } } });
    if (id && de !== m) grava(doc(de), 'update', { [tipo]: { [id]: { x: true } } });
    mes = m; filtro = ''; A.render();
  }
  async function finMoto() {
    const v = Math.round(conta(mes).liq * 100) / 100, e = motos()[0], id = e?.id || uid(), m = mes;
    if (await grava('compras/' + m, 'update', { rec: { [id]: e ? { v } : { n: 'Moto', v } } }))
      toast(e ? 'Receita Moto atualizada' : 'Receita Moto lançada', () => grava('compras/' + m, 'update', { rec: { [id]: e ? { v: e.v } : { x: true } } }));
  }

  /* ---------- formulários ---------- */
  const cv = (id, v) => `id="${id}" inputmode="decimal" placeholder="0,00" value="${v ? vtxt(+v) : ''}"`;
  // Campo vazio vale zero; se o texto não mudou, fica o número original, sem arredondar.
  const lv = (id, era) => { const s = $(id).value.trim(); return !s ? 0 : era && s === vtxt(+era) ? +era : num(s); };
  const dataOk = d => !d ? 'Escolha a data.' : d > hoje() ? 'A data não pode ser no futuro.' : '';
  const dataIni = () => mes === hoje().slice(0, 7) ? hoje() : addDias(addM(mes, 1) + '-01', -1);
  const obs = e => `<label>Observação<input id="wo" value="${esc(e?.o)}" autocomplete="off"></label>`;
  const nomes = L => lista('dn', L.map(e => e.n));
  const F = {
    wdia(id, m = mes) {
      const e = id ? T[m]?.dias?.[id] : null; if (id && !e) return;
      const mm = Math.round((e?.h || 0) * 60);
      return {
        h: `<h3>${id ? 'Editar dia' : 'Lançar dia'}</h3><label>Data<input id="wd" type="date" max="${hoje()}" value="${esc(e?.d || dataIni())}"></label><div class="tres"><label>99<input ${cv('wa', e?.a)}></label><label>Uber<input ${cv('wu', e?.u)}></label><label>Gorjeta<input ${cv('wg', e?.g)}></label></div><div class="tres"><label>Horas<input id="wh" inputmode="numeric" placeholder="0" value="${mm ? Math.floor(mm / 60) : ''}"></label><label>Minutos<input id="wm" inputmode="numeric" placeholder="0" value="${mm % 60 || ''}"></label><label>Km rodados<input id="wk" inputmode="decimal" placeholder="0,0" value="${e?.k ? String(e.k).replace('.', ',') : ''}"></label></div><p class="hint" id="wt" role="status"></p>${obs(e)}${botoes(id)}`,
        soma() { const v = ['wa', 'wu', 'wg'].map(i => lv(i)).reduce((s, x) => s + x, 0), h = (+$('wh').value || 0) + (+$('wm').value || 0) / 60; $('wt').textContent = v ? `Total ${brl(v)}${h ? `, ${brl(v / h)} por hora` : ''}` : 'Em Gorjeta entra também o que foi pago por fora.'; },
        on() { this.soma(); for (const i of ['wa', 'wu', 'wg', 'wh', 'wm']) $(i).addEventListener('input', () => this.soma()); if (!id) $('wa').focus(); },
        ok() {
          const d = $('wd').value, a = lv('wa', e?.a), u = lv('wu', e?.u), g = lv('wg', e?.g), k = $('wk').value.trim() ? num($('wk').value) : 0;
          const H = +$('wh').value || 0, M = $('wm').value ? +$('wm').value : 0, t = dataOk(d); if (t) return t;
          if (![a, u, g].every(v => v >= 0)) return 'Confira os valores, como 150,00.';
          if (!(a + u + g > 0)) return 'Coloque quanto você ganhou no dia.';
          if ($('wh').value.trim() && !/^\d+$/.test($('wh').value.trim()) || H > 24 || !(Number.isInteger(M) && M >= 0 && M < 60)) return 'Confira as horas e os minutos.';
          if (!(k >= 0)) return 'Confira os km rodados.';
          const n = H * 60 + M;
          salva('dias', id, m, { d, a, u, g, h: e && n === mm ? e.h : n / 60, k, o: $('wo').value.trim() });
        },
        del() { tira(doc(m), 'dias', id, 'Dia apagado'); }
      };
    },
    wcusto(id, m = mes) {
      const e = id ? T[m]?.custos?.[id] : null; if (id && !e) return;
      const todos = Object.keys(T).sort().reverse().flatMap(k => vivos(T[k].custos)).sort((a, b) => b.d.localeCompare(a.d));
      return {
        h: `<h3>${id ? 'Editar custo' : 'Novo custo'}</h3><label>Descrição<input id="fn" list="dn" value="${esc(e?.n)}" autocomplete="off" placeholder="Ex.: Gasolina"></label>${nomes(todos)}<div class="two"><label>Valor<input ${cv('wv', e?.v)}></label><label>Data<input id="wd" type="date" max="${hoje()}" value="${esc(e?.d || dataIni())}"></label></div><label>Tipo<select id="wc">${TIPOS.map(t => `<option ${t === (e?.c || TIPOS[0]) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${obs(e)}${botoes(id)}`,
        on() { let mao = !!id; $('wc').onchange = () => mao = true; $('fn').oninput = () => { if (!mao && $('fn').value) $('wc').value = palpite($('fn').value); }; },
        ok() {
          const n = $('fn').value.trim(), v = lv('wv', e?.v), d = $('wd').value; if (!n) return 'Escreva a descrição.';
          if (!(v > 0)) return 'Digite um valor, como 30,00.'; const t = dataOk(d); if (t) return t;
          salva('custos', id, m, { d, n, c: $('wc').value, v, o: $('wo').value.trim() });
        },
        del() { tira(doc(m), 'custos', id, 'Custo apagado'); }
      };
    },
    wpeca(id) {
      const e = id ? G.pecas?.[id] : null; if (id && !e) return;
      return {
        h: `<h3>${id ? 'Editar troca' : 'Registrar troca'}</h3><label>Peça ou serviço<input id="fn" list="dn" value="${esc(e?.n)}" autocomplete="off" placeholder="Ex.: Troca de óleo"></label>${nomes(vivos(G.pecas))}<div class="two"><label>Data<input id="wd" type="date" max="${hoje()}" value="${esc(e?.d || hoje())}"></label><label>Km no painel<input id="wk" inputmode="numeric" value="${e?.km || ''}"></label></div><label>Valor pago (opcional)<input ${cv('wv', e?.v)}></label>${obs(e)}${botoes(id)}`,
        ok() {
          const n = $('fn').value.trim(), d = $('wd').value, k = $('wk').value.trim() ? num($('wk').value) : 0, v = lv('wv', e?.v); if (!n) return 'Escreva qual peça foi trocada.';
          const t = dataOk(d); if (t) return t; if (!(k >= 0)) return 'Confira os km do painel.'; if (!(v >= 0)) return 'Confira o valor pago.';
          grava('config/trabalho', 'update', { pecas: { [id || uid()]: { d, n, km: k, v, o: $('wo').value.trim(), x: false } } });
        },
        del() { tira('config/trabalho', 'pecas', id, 'Troca apagada'); }
      };
    },
    wplano(d) {
      const p = G.plano?.[d] || {}, c = (i, n, k) => `<label>${n}<input id="${i}" type="time" value="${esc(p[k])}"></label>`;
      return {
        h: `<h3>${cap(SEM[d])}</h3><div class="two">${c('hi', 'Início', 'ini')}${c('hn', 'Intervalo', 'int')}</div><div class="two">${c('hv', 'Volta', 'vol')}${c('hf', 'Final', 'fim')}</div><label>Meta mínima do dia<input ${cv('wv', p.meta)}></label><p class="hint">Deixe tudo vazio nos dias de folga.</p>${botoes()}`,
        ok() {
          const ini = $('hi').value, int = $('hn').value, vol = $('hv').value, fim = $('hf').value, meta = lv('wv', p.meta);
          if (!ini !== !fim) return 'Coloque o início e o final.'; if (!int !== !vol) return 'Coloque o intervalo e a volta, ou deixe os dois vazios.';
          if (int && !ini) return 'Coloque o início e o final.'; if (!(meta >= 0)) return 'Confira a meta do dia.';
          grava('config/trabalho', 'update', { plano: { [d]: { ini, int, vol, fim, meta } } });
        }
      };
    },
    wfaixas() {
      const L = G.faixas?.length ? G.faixas : ['Ruim', 'Razoável', 'Bom', 'Ótimo'].map(n => ({ n, v: 0 }));
      return {
        h: `<h3>Metas por hora</h3>${L.map((f, i) => `<label>${esc(f.n)}<input ${cv('w' + i, f.v)}></label>`).join('')}${botoes()}`,
        ok() { const v = L.map((f, i) => ({ n: f.n, v: lv('w' + i, f.v) })); if (!v.every(f => f.v > 0)) return 'Preencha todos os valores.'; grava('config/trabalho', 'update', { faixas: v }); }
      };
    },
    wgas() {
      const g = G.gas || {};
      return {
        h: `<h3>Gasolina</h3><div class="two"><label>Preço do litro<input ${cv('wv', g.litro)}></label><label>Km por litro<input id="wk" inputmode="decimal" value="${g.km ? String(g.km).replace('.', ',') : ''}"></label></div>${botoes()}`,
        ok() { const litro = lv('wv', g.litro), k = num($('wk').value); if (!(litro > 0 && k > 0)) return 'Preencha o preço e o consumo.'; grava('config/trabalho', 'update', { gas: { litro, km: k } }); }
      };
    }
  };

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('button') || e.target.closest('#pw .row')?.querySelector('button.t'); if (!b?.dataset.w) return;
    const w = b.dataset.w, i = w.indexOf(':'), a = i < 0 ? w : w.slice(0, i), v = i < 0 ? '' : w.slice(i + 1);
    if (a === 'vai') { mes = addM(mes, +v); filtro = ''; render(); }
    else if (a === 'mes') { mes = v; location.hash = '#trabalho'; }
    else if (a === 'tipo') { filtro = filtro === v ? '' : v; render(); }
    else if (a === 'importa') $('abrir').click();
    else if (a === 'fin') { b.disabled = true; finMoto(); }
    else abre('w' + a, v || undefined);
  });
  $('pw').addEventListener('change', e => { if (e.target.id === 'wfora') grava(doc(mes), 'update', { fora: !e.target.checked }); });
  $('pw').addEventListener('toggle', e => { const a = e.target.dataset?.ano; if (a) e.target.open ? abertos.add(a) : abertos.delete(a); }, true);
  const pronto = f => A.estado().okK ? f() : toast('Ainda carregando. Tente de novo.');
  $('bDia').onclick = () => pronto(BOTAO[pagina()][1]);
  $('bCusto').onclick = () => pronto(() => abre('wcusto'));
  return { pagina, le, render, F };
}

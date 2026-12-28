'use strict';

const practice = document.querySelector('section#pratica');
if (practice) {
  const steps = [...practice.querySelectorAll('.passos li')];
  const status = practice.querySelector('#passo-status');
  const actions = practice.querySelector('#passo-acoes');
  const back = practice.querySelector('#anterior');
  const next = practice.querySelector('#proximo');
  const toggle = practice.querySelector('#todos');
  let index = 0;
  let showAll = false;

  function renderSteps() {
    status.hidden = showAll;
    status.querySelector('span').textContent = index + 1;
    steps.forEach((step, position) => { step.hidden = !showAll && position !== index; });
    back.hidden = showAll || index === 0;
    next.hidden = showAll;
    next.textContent = index === steps.length - 1 ? 'Recomeçar' : 'Próximo passo';
    toggle.textContent = showAll ? 'Ver um passo por vez' : 'Ver todos os passos';
  }

  function changeStep(position) {
    index = position;
    renderSteps();
    steps[index].tabIndex = -1;
    steps[index].focus();
  }

  back.addEventListener('click', () => changeStep(index - 1));
  next.addEventListener('click', () => changeStep((index + 1) % steps.length));
  toggle.addEventListener('click', () => {
    showAll = !showAll;
    renderSteps();
  });
  actions.hidden = false;
  renderSteps();
}

const checkin = document.querySelector('#checkin-controles');
if (checkin) {
  const result = checkin.querySelector('#checkinResult');
  const buttons = [...checkin.querySelectorAll('[data-state]')];
  const initialResult = result.textContent;
  const messages = {
    ok: ['Observe o que está funcionando.', 'Escolha uma ação simples para sustentar seu bem-estar, sem transformar cuidado em obrigação.', 'praticas.html#pratica', 'Experimentar uma prática'],
    alerta: ['Reduza a quantidade de decisões.', 'Escolha uma ação pequena e, se possível, converse com alguém de confiança.', 'praticas.html#trilhas', 'Escolher uma trilha'],
    mal: ['Priorize apoio e segurança.', 'Procure uma pessoa de confiança e apoio profissional. Em risco imediato, ligue 192 ou procure uma emergência.', 'apoio.html', 'Acessar apoio imediato']
  };

  function clear() {
    buttons.forEach(button => button.setAttribute('aria-pressed', 'false'));
    result.textContent = initialResult;
  }

  buttons.forEach(button => {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') {
        clear();
        return;
      }
      buttons.forEach(choice => choice.setAttribute('aria-pressed', String(button === choice)));
      const [title, copy, url, label] = messages[button.dataset.state];
      const strong = document.createElement('strong');
      const paragraph = document.createElement('p');
      const link = document.createElement('a');
      strong.textContent = title;
      paragraph.textContent = copy;
      link.href = url;
      link.textContent = label;
      result.replaceChildren(strong, paragraph, link);
    });
  });

  checkin.querySelector('#limpar').addEventListener('click', clear);
  addEventListener('pageshow', event => { if (event.persisted) clear(); });
  checkin.hidden = false;
}

if (document.querySelector('[data-guide-home]')) {
  const legacyLinks = new Map([
    ['#apoio-imediato', 'apoio.html'],
    ['#biblioteca', 'temas.html'],
    ['#trilhas', 'praticas.html#trilhas'],
    ['#pratica', 'praticas.html#pratica'],
    ['#checkin', 'checkin.html'],
    ['#videos', 'assistir.html'],
    ['#referencias', 'recursos.html#referencias'],
    ['#ferramentas', 'recursos.html#ferramentas'],
    ['#contato', 'recursos.html#contato']
  ]);
  const destination = legacyLinks.get(location.hash);
  if (destination) location.replace(destination);

  const shareButton = document.querySelector('#compartilhar');
  const shareStatus = document.querySelector('#guia-share-status');
  const canonical = document.querySelector('link[rel=canonical]').href;

  shareButton.hidden = false;
  shareButton.addEventListener('click', async () => {
    try {
      if (navigator.share) {
        await navigator.share({title: 'Guia de Apoio à Saúde Mental', url: canonical});
        shareStatus.textContent = 'Compartilhamento solicitado.';
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(canonical);
        shareStatus.textContent = 'Link copiado.';
        return;
      }
    } catch (error) {
      if (error?.name === 'AbortError') {
        shareStatus.textContent = 'Compartilhamento cancelado.';
        return;
      }
    }
    const publicLink = document.createElement('a');
    publicLink.href = canonical;
    publicLink.textContent = canonical;
    shareStatus.replaceChildren('Copie o endereço do guia: ', publicLink);
  });
}

const players = document.querySelectorAll('audio, video');
for (const player of players) {
  player.addEventListener('play', () => {
    for (const other of players) {
      if (other !== player && !other.paused) other.pause();
    }
  });
  const disclosure = player.closest('details');
  disclosure?.addEventListener('toggle', () => {
    if (!disclosure.open) player.pause();
  });
}

// Navegação responsiva, com links disponíveis se o JavaScript estiver desativado.
{const header=document.querySelector('.rm-unified-header');const toggle=header?.querySelector('#nav-toggle');const nav=header?.querySelector('#navigation');if(toggle&&nav){header.classList.add('rm-menu-enabled');const close=()=>{toggle.setAttribute('aria-expanded','false');nav.classList.remove('is-open')};toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open)});nav.addEventListener('click',e=>{if(e.target.closest('a'))close()});header.addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('is-open')){close();toggle.focus()}});}}

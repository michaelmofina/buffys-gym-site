import {request, makeNote, fitNotes, createGoalReader} from './goal-notes.js?v=489f2ec7ee';

const rail = document.getElementById('goal-preview');
const {read} = createGoalReader();

function showPreview(goals) {
  if (!goals.length) {
    rail.closest('section').querySelector('.goals-intro').textContent =
      'Be the first to add a goal. Tap the NFC tag at Buffy’s to get started.';
    return;
  }

  // Draw from the wall without replacement. Keep the same selection while resizing.
  const pool = [...goals];
  const cards = [];
  while (pool.length && cards.length < 6) {
    const [item] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    const slot = document.createElement('div');
    slot.className = 'goal-slot';
    const el = makeNote(item);
    el.addEventListener('click', () => read(item, el));
    slot.append(el);
    rail.append(slot);
    cards.push(el);
  }
  rail.tabIndex = 0;

  // Measure the unrotated slot so the paper, handwriting and signatures scale together.
  function sizeNotes() {
    const s = rail.firstElementChild.offsetWidth;
    if (!s) return;
    for (const el of cards) el.style.setProperty('--size', s + 'px');
    fitNotes(cards.map(el => ({el,s})));
  }
  sizeNotes();
  new ResizeObserver(sizeNotes).observe(rail.firstElementChild);
  document.fonts.ready.then(sizeNotes);
}

// A feed outage shouldn't leave an empty strip on the homepage.
request('goals').then(showPreview, () => { rail.closest('section').hidden = true; });

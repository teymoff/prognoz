const plans = [
  { name: 'Lite', data: '3 GB', days: 7, price: 7, perks: ['Мгновенная активация', 'Поддержка 4G/LTE'] },
  { name: 'Traveler', data: '10 GB', days: 30, price: 21, perks: ['Раздача интернета', 'Роуминг в 45 странах'] },
  { name: 'Unlimited+', data: 'Unlimited*', days: 15, price: 39, perks: ['Приоритетная сеть', '24/7 VIP support'] }
];

const coverage = ['France', 'Germany', 'Italy', 'Spain', 'Japan', 'South Korea', 'Thailand', 'UAE', 'Saudi Arabia', 'USA', 'Canada', 'Mexico', 'Brazil', 'Australia'];

const testimonials = [
  '"Подключился в аэропорту за 90 секунд. В Риме интернет летал!" — Илья, Москва',
  '"Никаких SIM в киосках, просто купил заранее и всё заработало в Токио." — Алина, СПб',
  '"Для командировок в США идеальное решение, прозрачная цена." — Дмитрий, Казань'
];

const planCards = document.getElementById('planCards');
plans.forEach((p) => {
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML = `
    <h3>${p.name}</h3>
    <p class="price">$${p.price}</p>
    <p>${p.data} / ${p.days} дней</p>
    <ul>${p.perks.map((perk) => `<li>${perk}</li>`).join('')}</ul>
    <button class="btn secondary" type="button">Выбрать</button>
  `;
  planCards.appendChild(card);
});

const countrySearch = document.getElementById('countrySearch');
const countryList = document.getElementById('countryList');

function renderCountries(filter = '') {
  countryList.innerHTML = '';
  coverage
    .filter((country) => country.toLowerCase().includes(filter.toLowerCase()))
    .forEach((country) => {
      const span = document.createElement('span');
      span.className = 'chip';
      span.textContent = country;
      countryList.appendChild(span);
    });
}
renderCountries();
countrySearch.addEventListener('input', (e) => renderCountries(e.target.value));

const rates = { eu: 1.8, usa: 2.4, asia: 2.1, mena: 2.2 };
document.getElementById('calcForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const destination = document.getElementById('destination').value;
  const days = Number(document.getElementById('days').value);
  const users = Number(document.getElementById('users').value);

  const estimatedGb = Math.ceil((days * 0.7) * users);
  const total = Math.ceil(estimatedGb * rates[destination]);

  document.getElementById('calcResult').innerHTML = `
    Рекомендуемый объем: <strong>${estimatedGb} GB</strong><br/>
    Ориентировочная стоимость: <strong>$${total}</strong>
  `;
});

let idx = 0;
const testimonialBox = document.getElementById('testimonialBox');
function rotateTestimonials() {
  testimonialBox.textContent = testimonials[idx];
  idx = (idx + 1) % testimonials.length;
}
rotateTestimonials();
setInterval(rotateTestimonials, 3500);

document.querySelectorAll('.faq-item button').forEach((btn) => {
  btn.addEventListener('click', () => {
    btn.parentElement.classList.toggle('open');
  });
});

const leadForm = document.getElementById('leadForm');
const leadMessage = document.getElementById('leadMessage');
leadForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const email = document.getElementById('leadEmail').value.trim();
  const leads = JSON.parse(localStorage.getItem('roamixLeads') || '[]');
  leads.push({ email, date: new Date().toISOString() });
  localStorage.setItem('roamixLeads', JSON.stringify(leads));
  leadMessage.textContent = `Готово! Промокод отправлен на ${email}`;
  leadForm.reset();
});

const themeToggle = document.getElementById('themeToggle');
if (localStorage.getItem('roamixTheme') === 'dark') {
  document.body.classList.add('dark');
  themeToggle.textContent = '☀️';
}

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const dark = document.body.classList.contains('dark');
  localStorage.setItem('roamixTheme', dark ? 'dark' : 'light');
  themeToggle.textContent = dark ? '☀️' : '🌙';
});

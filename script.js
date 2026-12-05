/**
 * 簿記理論 〇×学習アプリ - メインロジック
 * モード: self(全30問順番) / random10(ランダム10問) / genre(ジャンル別)
 * APIキーなしで動作。APIキーありでAI判定も利用可能。
 */

const API_KEY_STORAGE_KEY = 'bk_theory_api_key';
const API_ENDPOINT_STORAGE_KEY = 'bk_theory_api_endpoint';
const WRONG_QUESTIONS_STORAGE_KEY = 'bk_wrong_question_ids';
const QUESTIONS_URL = './questions.json';

let questions = [];
let currentQuestions = [];
let questionIndex = 0;
let mode = null;
let userSelection = null;
let score = 0;
let apiKey = localStorage.getItem(API_KEY_STORAGE_KEY) || '';
let apiEndpoint = localStorage.getItem(API_ENDPOINT_STORAGE_KEY) || '';
let hasApiKey = !!apiKey;

const apiSetupEl = document.getElementById('api-setup');
const modeSelectEl = document.getElementById('mode-select');
const startConfirmEl = document.getElementById('start-confirm');
const quizEl = document.getElementById('quiz');
const apiKeyInput = document.getElementById('api-key');
const apiEndpointInput = document.getElementById('api-endpoint');
const saveApiKeyBtn = document.getElementById('save-api-key');
const apiStatusEl = document.getElementById('api-status');

const qModeTitleEl = document.getElementById('q-mode-title');
const qProgressEl = document.getElementById('q-progress');
const qModeBadgeEl = document.getElementById('q-mode-badge');
const qCategoryEl = document.getElementById('q-category');
const qLevelEl = document.getElementById('q-level');
const qStatementEl = document.getElementById('q-statement');
const btnMaru = document.getElementById('btn-maru');
const btnBatsu = document.getElementById('btn-batsu');
const correctionBoxEl = document.getElementById('correction-box');
const userCorrectionInput = document.getElementById('user-correction');
const submitAnswerBtn = document.getElementById('submit-answer');
const loadingEl = document.getElementById('loading');
const resultEl = document.getElementById('result');
const resultBadgeEl = document.getElementById('result-badge');
const resultFeedbackEl = document.getElementById('result-feedback');
const resultCorrectionEl = document.getElementById('result-correction');
const nextQuestionBtn = document.getElementById('next-question');

const btnModeSelf = document.getElementById('btn-mode-self');
const btnModeRandom = document.getElementById('btn-mode-random');
const btnModeGenre = document.getElementById('btn-mode-genre');
const btnModePast = document.getElementById('btn-mode-past');
const btnStartQuiz = document.getElementById('btn-start-quiz');
const btnBackToMode = document.getElementById('btn-back-to-mode');
const genreListEl = document.getElementById('genre-list');
const genreButtonsEl = document.getElementById('genre-buttons');

if (apiKey) apiKeyInput.value = apiKey;
if (apiEndpoint) apiEndpointInput.value = apiEndpoint;

async function init() {
  try {
    const res = await fetch(QUESTIONS_URL);
    if (!res.ok) throw new Error(`問題ファイルの読み込みに失敗しました (${res.status})`);
    questions = await res.json();
    if (questions.length === 0) throw new Error('問題が見つかりませんでした');
  } catch (err) {
    alert(err.message);
    return;
  }

  saveApiKeyBtn.addEventListener('click', handleSaveApiKey);
  document.getElementById('skip-api-key').addEventListener('click', () => {
    apiSetupEl.classList.add('hidden');
    showModeSelect();
  });
  btnModeSelf.addEventListener('click', () => prepareStartConfirm('self'));
  btnModeRandom.addEventListener('click', () => prepareStartConfirm('random10'));
  btnModeGenre.addEventListener('click', () => {
    genreListEl.classList.remove('hidden');
    renderGenreButtons();
  });
  btnModePast.addEventListener('click', () => prepareStartConfirm('past'));
  btnStartQuiz.addEventListener('click', () => startQuizFromConfirm());
  btnBackToMode.addEventListener('click', () => {
    startConfirmEl.classList.add('hidden');
    modeSelectEl.classList.remove('hidden');
  });
  btnMaru.addEventListener('click', () => selectChoice('maru'));
  btnBatsu.addEventListener('click', () => selectChoice('batsu'));
  submitAnswerBtn.addEventListener('click', handleSubmitAnswer);
  nextQuestionBtn.addEventListener('click', handleNextQuestion);

  if (hasApiKey) {
    showModeSelect();
  } else {
    apiSetupEl.classList.remove('hidden');
  }
}

function handleSaveApiKey() {
  const key = apiKeyInput.value.trim();
  const endpoint = apiEndpointInput.value.trim();

  if (!key) {
    apiStatusEl.textContent = 'APIキーを入力してください。';
    apiStatusEl.style.color = '#c00000';
    return;
  }

  apiKey = key;
  apiEndpoint = endpoint;
  hasApiKey = true;
  localStorage.setItem(API_KEY_STORAGE_KEY, apiKey);
  localStorage.setItem(API_ENDPOINT_STORAGE_KEY, apiEndpoint);

  apiStatusEl.textContent = 'APIキーを保存しました。';
  apiStatusEl.style.color = '#2e7d32';

  setTimeout(() => {
    apiSetupEl.classList.add('hidden');
    showModeSelect();
  }, 800);
}

function showModeSelect() {
  apiSetupEl.classList.add('hidden');
  quizEl.classList.add('hidden');
  startConfirmEl.classList.add('hidden');
  modeSelectEl.classList.remove('hidden');
  genreListEl.classList.add('hidden');
}

function renderGenreButtons() {
  const categories = [...new Set(questions.map(q => q.category))];
  genreButtonsEl.innerHTML = '';
  categories.forEach(cat => {
    const btn = document.createElement('button');
    btn.textContent = cat;
    btn.className = 'btn';
    btn.style.flex = '1 1 120px';
    btn.addEventListener('click', () => prepareGenreStartConfirm(cat));
    genreButtonsEl.appendChild(btn);
  });
}

function prepareStartConfirm(m) {
  mode = m;
  questionIndex = 0;
  score = 0;

  if (m === 'self') {
    currentQuestions = [...questions];
    document.getElementById('start-mode-name').textContent = '自己採点モード（全150問順番）';
    document.getElementById('start-problem-count').textContent = `問題数：${currentQuestions.length}問`;
  } else if (m === 'random10') {
    currentQuestions = shuffle([...questions]).slice(0, 10);
    document.getElementById('start-mode-name').textContent = 'ランダム10問モード';
    document.getElementById('start-problem-count').textContent = `問題数：${currentQuestions.length}問`;
  } else if (m === 'past') {
    currentQuestions = shuffle([...questions]);
    document.getElementById('start-mode-name').textContent = '過去問モード（全150問ランダム順）';
    document.getElementById('start-problem-count').textContent = `問題数：${currentQuestions.length}問`;
  }

  modeSelectEl.classList.add('hidden');
  quizEl.classList.add('hidden');
  startConfirmEl.classList.remove('hidden');
}

function startQuizFromConfirm() {
  const title = mode === 'self' ? '自己採点モード（全150問順番）' : mode === 'random10' ? 'ランダム10問モード' : mode === 'past' ? '過去問モード（全150問ランダム順）' : 'ジャンル別反復学習';
  enterQuiz(title, mode);
}

function prepareGenreStartConfirm(category) {
  mode = 'genre';
  currentQuestions = questions.filter(q => q.category === category);
  if (currentQuestions.length === 0) {
    alert('そのジャンルの問題が見つかりませんでした。');
    return;
  }
  const wrongIds = getWrongQuestionIds();
  const wrongQs = currentQuestions.filter(q => wrongIds.includes(q.id));
  const otherQs = currentQuestions.filter(q => !wrongIds.includes(q.id));
  currentQuestions = [...wrongQs, ...otherQs];
  questionIndex = 0;
  score = 0;

  document.getElementById('start-mode-name').textContent = `ジャンル別反復学習：${category}`;
  document.getElementById('start-problem-count').textContent = `問題数：${currentQuestions.length}問`;

  genreListEl.classList.add('hidden');
  modeSelectEl.classList.add('hidden');
  startConfirmEl.classList.remove('hidden');
}

function enterQuiz(title, m) {
  modeSelectEl.classList.add('hidden');
  genreListEl.classList.add('hidden');
  quizEl.classList.remove('hidden');
  resultEl.classList.add('hidden');

  qModeTitleEl.textContent = title;
  qModeBadgeEl.textContent = m === 'random10' ? '10問中' : m === 'genre' ? '反復学習' : m === 'past' ? '過去問' : '全150問';
  qProgressEl.textContent = m === 'random10' ? `1 / ${currentQuestions.length}` : `${questionIndex + 1} / ${currentQuestions.length}`;

  showQuestion();
}

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

function getWrongQuestionIds() {
  try {
    const raw = localStorage.getItem(WRONG_QUESTIONS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveWrongQuestionId(qId) {
  const ids = getWrongQuestionIds();
  if (!ids.includes(qId)) {
    ids.push(qId);
    localStorage.setItem(WRONG_QUESTIONS_STORAGE_KEY, JSON.stringify(ids));
  }
}

function removeWrongQuestionId(qId) {
  const ids = getWrongQuestionIds().filter(id => id !== qId);
  localStorage.setItem(WRONG_QUESTIONS_STORAGE_KEY, JSON.stringify(ids));
}

function showQuestion() {
  const q = currentQuestions[questionIndex];

  btnMaru.classList.remove('selected');
  btnBatsu.classList.remove('selected');
  userSelection = null;
  userCorrectionInput.value = '';
  correctionBoxEl.classList.add('hidden');
  submitAnswerBtn.classList.add('hidden');
  resultEl.classList.add('hidden');

  qCategoryEl.textContent = q.category;
  qLevelEl.textContent = q.level;
  qStatementEl.textContent = q.statement;

  if (mode === 'random10') {
    qProgressEl.textContent = `${questionIndex + 1} / ${currentQuestions.length}`;
  } else if (mode === 'genre') {
    qProgressEl.textContent = `${questionIndex + 1} / ${currentQuestions.length}`;
  } else if (mode === 'past') {
    qProgressEl.textContent = `${questionIndex + 1} / ${currentQuestions.length}`;
  } else {
    qProgressEl.textContent = `${questionIndex + 1} / ${questions.length}`;
  }
}

function selectChoice(choice) {
  userSelection = choice;

  btnMaru.classList.remove('selected');
  btnBatsu.classList.remove('selected');

  if (choice === 'maru') {
    btnMaru.classList.add('selected');
    correctionBoxEl.classList.add('hidden');
    userCorrectionInput.value = '';
  } else {
    btnBatsu.classList.add('selected');
    correctionBoxEl.classList.remove('hidden');
    // ×を選んだら修正入力エリアにフォーカス
    setTimeout(() => userCorrectionInput.focus(), 100);
  }

  submitAnswerBtn.classList.remove('hidden');
}

async function handleSubmitAnswer() {
  if (!userSelection) return;

  const q = currentQuestions[questionIndex];
  const userCorrection = userCorrectionInput.value.trim();

  // ×を選んでいて修正記述が空の場合は入力を促す
  if (userSelection === 'batsu' && !userCorrection) {
    alert('×を選んだ場合は、間違っている箇所を入力してください。');
    userCorrectionInput.focus();
    return;
  }

  submitAnswerBtn.disabled = true;
  loadingEl.classList.remove('hidden');
  resultEl.classList.add('hidden');

  try {
    if (hasApiKey && apiKey) {
      const aiResult = await judgeWithAI(q, userSelection, userCorrection);
      showAIResult(q, userSelection, userCorrection, aiResult);
    } else {
      showSystemResult(q, userSelection, userCorrection);
    }
  } catch (err) {
    alert('判定中にエラーが発生しました: ' + err.message);
  } finally {
    submitAnswerBtn.disabled = false;
    loadingEl.classList.add('hidden');
  }
}

function showSystemResult(q, userSelection, userCorrection) {
  const correctChoice = q.answer === '〇' ? 'maru' : 'batsu';
  const isCorrect = userSelection === correctChoice;
  const userText = userSelection === 'maru' ? '〇（正しい）' : '×（間違っている）';
  const correctText = q.answer === '〇' ? '〇（正しい）' : '×（間違っている）';

  resultBadgeEl.textContent = isCorrect ? '正解です！' : '不正解です。';
  resultBadgeEl.className = 'result-badge ' + (isCorrect ? 'correct' : 'incorrect');

  let msg =
    `あなたの選択：${userText}\n\n` +
    `正解：${correctText}\n\n` +
    `【解説】${q.explanation}`;

  resultFeedbackEl.textContent = msg;

  resultCorrectionEl.innerHTML = '';

  // ×を選んでいて修正記述がある場合、自分の記述を先に表示
  if (userSelection === 'batsu' && userCorrection) {
    const userStrong = document.createElement('strong');
    userStrong.textContent = '【あなたの修正記述】';
    userStrong.style.color = '#c62828';
    const userP = document.createElement('p');
    userP.textContent = userCorrection;
    userP.style.background = '#fff3f3';
    userP.style.border = '1px solid #ffcccc';
    userP.style.borderRadius = '6px';
    userP.style.padding = '12px';
    userP.style.marginBottom = '12px';
    resultCorrectionEl.appendChild(userStrong);
    resultCorrectionEl.appendChild(userP);
  }

  const strong = document.createElement('strong');
  strong.textContent = '【正しい修正箇所の記述例】';
  const p = document.createElement('p');
  p.textContent = q.explanation;
  resultCorrectionEl.appendChild(strong);
  resultCorrectionEl.appendChild(p);

  if (!isCorrect) {
    saveWrongQuestionId(q.id);
  } else {
    removeWrongQuestionId(q.id);
  }

  if (isCorrect && mode === 'random10') {
    score++;
  }

  resultEl.classList.remove('hidden');

  if (mode === 'random10' && questionIndex === currentQuestions.length - 1) {
    nextQuestionBtn.textContent = '結果サマリーを見る';
  } else {
    nextQuestionBtn.textContent = '次の問題へ';
  }
}

function showAIResult(q, userSelection, userCorrection, aiResult) {
  const isCorrect = aiResult.isCorrect === true;

  resultBadgeEl.textContent = isCorrect ? '正解です！' : '不正解です。';
  resultBadgeEl.className = 'result-badge ' + (isCorrect ? 'correct' : 'incorrect');

  resultFeedbackEl.textContent = aiResult.feedback || 'フィードバックがありませんでした。';

  resultCorrectionEl.innerHTML = '';

  // ×を選んでいて修正記述がある場合、自分の記述を先に表示
  if (userSelection === 'batsu' && userCorrection) {
    const userStrong = document.createElement('strong');
    userStrong.textContent = '【あなたの修正記述】';
    userStrong.style.color = '#c62828';
    const userP = document.createElement('p');
    userP.textContent = userCorrection;
    userP.style.background = '#fff3f3';
    userP.style.border = '1px solid #ffcccc';
    userP.style.borderRadius = '6px';
    userP.style.padding = '12px';
    userP.style.marginBottom = '12px';
    resultCorrectionEl.appendChild(userStrong);
    resultCorrectionEl.appendChild(userP);
  }

  if (!isCorrect && aiResult.correctionAdvice) {
    const strong = document.createElement('strong');
    strong.textContent = '【正しい修正箇所の記述例】';
    const p = document.createElement('p');
    p.textContent = aiResult.correctionAdvice;
    resultCorrectionEl.appendChild(strong);
    resultCorrectionEl.appendChild(p);
  } else if (isCorrect) {
    const p = document.createElement('p');
    p.textContent = '正しい理解です。お疲れ様でした！';
    resultCorrectionEl.appendChild(p);
  }

  if (!isCorrect) {
    saveWrongQuestionId(q.id);
  } else {
    removeWrongQuestionId(q.id);
  }

  resultEl.classList.remove('hidden');

  if (mode === 'random10' && questionIndex === currentQuestions.length - 1) {
    nextQuestionBtn.textContent = '結果サマリーを見る';
  } else {
    nextQuestionBtn.textContent = '次の問題へ';
  }
}

function handleNextQuestion() {
  if (mode === 'random10' && questionIndex === currentQuestions.length - 1) {
    showRandom10Summary();
    return;
  }

  questionIndex++;

  if (questionIndex >= currentQuestions.length) {
    showQuizComplete();
    return;
  }

  resultEl.classList.add('hidden');
  showQuestion();
}

function showQuizComplete() {
  quizEl.classList.add('hidden');
  resultEl.classList.remove('hidden');

  resultBadgeEl.textContent = '全問題修了しました！';
  resultBadgeEl.className = 'result-badge correct';

  const wrongIds = getWrongQuestionIds();
  let msg = `出題終了です。\n\n`;
  if (mode === 'genre') {
    msg += `このジャンルの全${currentQuestions.length}問を出題しました。\n`;
  } else {
    msg += `全${questions.length}問を出題しました。\n`;
  }
  msg += `間違えた問題：${wrongIds.length}問\n`;
  msg += `ジャンル別反復学習モードで、間違えた問題を重点的に復習できます。`;

  resultFeedbackEl.textContent = msg;
  resultCorrectionEl.innerHTML = '';

  nextQuestionBtn.textContent = 'モード選択に戻る';
  nextQuestionBtn.onclick = () => {
    resultEl.classList.add('hidden');
    startConfirmEl.classList.add('hidden');
    modeSelectEl.classList.remove('hidden');
    nextQuestionBtn.textContent = '次の問題へ';
    nextQuestionBtn.onclick = handleNextQuestion;
  };
}

function showRandom10Summary() {
  quizEl.classList.add('hidden');
  resultEl.classList.remove('hidden');

  resultBadgeEl.textContent = `ランダム10問 結果：${score} / 10 正解`;
  resultBadgeEl.className = 'result-badge ' + (score >= 8 ? 'correct' : 'incorrect');

  const wrongIds = getWrongQuestionIds();
  const wrongInThisSet = currentQuestions.filter(q => wrongIds.includes(q.id));
  let msg = `10問中 ${score} 問正解でした。\n\n`;
  msg += `間違えた問題：${wrongInThisSet.length}問\n`;
  if (wrongInThisSet.length > 0) {
    msg += `\n【間違えた問題のジャンル】\n`;
    const genres = [...new Set(wrongInThisSet.map(q => q.category))];
    msg += genres.join('、');
    msg += `\n\nジャンル別反復学習モードで重点的に復習しましょう。`;
  } else {
    msg += `\n全問正解です！お見事です。`;
  }

  resultFeedbackEl.textContent = msg;
  resultCorrectionEl.innerHTML = '';

  nextQuestionBtn.textContent = 'モード選択に戻る';
  nextQuestionBtn.onclick = () => {
    resultEl.classList.add('hidden');
    startConfirmEl.classList.add('hidden');
    modeSelectEl.classList.remove('hidden');
    nextQuestionBtn.textContent = '次の問題へ';
    nextQuestionBtn.onclick = handleNextQuestion;
  };
}

async function judgeWithAI(q, userSelection, userCorrection) {
  const userAnswerText = userSelection === 'maru' ? '〇（正しい）' : '×（間違っている）';

  const systemPrompt = `あなたは簿記の専門家です。
与えられた理論問題について、受験者の回答が正しいかどうかを判定し、フィードバックを出力してください。
「何が足りていないか」を具体的に指摘してください。
以下のJSON形式でのみ回答してください。余分なテキストは不要です。

{
  "isCorrect": boolean,
  "feedback": "string",
  "correctionAdvice": "string|null"
}`;

  const userPrompt = `【出題文】
${q.statement}

【正解】
${q.answer}

【受験者の回答】
${userAnswerText}

${userSelection === 'batsu' && userCorrection ? `【受験者の修正箇所】
${userCorrection}` : ''}

上記を踏まえて、JSON形式で回答してください。`;

  const endpoint = apiEndpoint || 'https://api.openai.com/v1/chat/completions';

  const body = {
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt }
    ],
    temperature: 0.3,
    response_format: { type: 'json_object' }
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`APIエラー (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error('AIからの応答が空でした');

  return JSON.parse(content);
}

init();

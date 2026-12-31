let chapters = [];
let loadedChapters = {};
let activeQuestions = [];
let current = 0;
let correct = 0;
let userAnswers = []; // Track user's answers for each question
let answerTimer = null; // Läuft, solange das Feedback zur Antwort sichtbar ist

const chapterSelect = document.getElementById("chapterSelect");
const chapterReview = document.getElementById("chapterReview");
const quiz = document.getElementById("quiz");
const result = document.getElementById("result");
const welcome = document.getElementById("welcome");

// ======= MOBILE NAV (Burger Menu) ========
function toggleNav(){
    const header = document.querySelector("header");
    const burger = document.querySelector(".burger-btn");
    if(!header) return;
    const isOpen = header.classList.toggle("nav-open");
    if(burger) burger.setAttribute("aria-expanded", String(isOpen));
}

function closeNav(){
    const header = document.querySelector("header");
    const burger = document.querySelector(".burger-btn");
    if(header) header.classList.remove("nav-open");
    if(burger) burger.setAttribute("aria-expanded", "false");
}

// Menü auf Mobile automatisch schließen, sobald ein Nav-Button geklickt wird.
(function initNavAutoClose(){
    const nav = document.querySelector(".header-nav");
    if(!nav) return;
    nav.addEventListener("click", e => {
        const target = e.target;
        if(target && target.tagName === "BUTTON"){
            closeNav();
        }
    });
})();

// ======= HELPER FUNCTIONS ========
function formatChapterDisplayName(filename) {
    return filename
        .replace('.json', '')
        .replace(/-/g, ' ')
        .replace(/ae/g, 'ä')
        .replace(/oe/g, 'ö')
        .replace(/ue/g, 'ü')
        .replace(/Ae/g, 'Ä')
        .replace(/Oe/g, 'Ö')
        .replace(/Ue/g, 'Ü');
}

async function ensureMetaLoaded() {
    if (chapters.length > 0) return;
    const r = await fetch("data/meta.json");
    if (!r.ok) {
        throw new Error(`Failed to load chapter list: ${r.status} ${r.statusText}`);
    }
    chapters = (await r.json()).chapters;
}

async function ensureAllChaptersLoaded() {
    await ensureMetaLoaded();
    await Promise.all(chapters.map(async ch => {
        if (!loadedChapters[ch]) {
            const r = await fetch(`data/${ch}`);
            if (!r.ok) {
                throw new Error(`Failed to load chapter ${ch}: ${r.status} ${r.statusText}`);
            }
            loadedChapters[ch] = await r.json();
        }
    }));
}

// ======= INIT ========
ensureMetaLoaded().catch(error => console.error("Error loading chapter list:", error));

// ======= UI ========
// Verhindert, dass eine noch laufende Antwort-Verzögerung nach dem
// Verlassen des Quiz die nächste Frage oder das Ergebnis einblendet.
function cancelPendingAnswer(){
    clearTimeout(answerTimer);
    answerTimer = null;
}

function showWelcome(){
    cancelPendingAnswer();
    welcome.classList.remove("hidden");
    chapterSelect.classList.add("hidden");
    chapterReview.classList.add("hidden");
    quiz.classList.add("hidden");
    result.classList.add("hidden");
}

async function openChapterMode(){
    cancelPendingAnswer();
    welcome.classList.add("hidden");
    chapterSelect.classList.remove("hidden");
    chapterReview.classList.add("hidden");
    quiz.classList.add("hidden");
    result.classList.add("hidden");

    chapterSelect.innerHTML = `
        <h2>Kapitel wählen</h2>
    `;

    try {
        // Load all chapters in parallel
        await ensureAllChaptersLoaded();

        // Create buttons after all chapters are loaded
        chapters.forEach(ch => {
            const questionCount = loadedChapters[ch].questions.length;
            let btn = document.createElement("button");
            btn.innerText = `${formatChapterDisplayName(ch)} (${questionCount})`;
            btn.onclick = () => loadChapter(ch);
            chapterSelect.appendChild(btn);
        });
    } catch(error) {
        console.error("Error loading chapters:", error);
        chapterSelect.innerHTML += `<p>Fehler beim Laden der Kapitel. Bitte versuchen Sie es erneut.</p>`;
    }
}

function loadChapter(name){
    if(loadedChapters[name]){
        startQuiz(loadedChapters[name].questions);
        return;
    }

    fetch(`data/${name}`)
    .then(r => r.json())
    .then(data => {
        loadedChapters[name] = data;
        startQuiz(data.questions);
    });
}

// ======= CHAPTER REVIEW ========
async function openChapterReview(){
    cancelPendingAnswer();
    welcome.classList.add("hidden");
    chapterReview.classList.remove("hidden");
    chapterSelect.classList.add("hidden");
    quiz.classList.add("hidden");
    result.classList.add("hidden");

    chapterReview.innerHTML = `
        <h2>Kapitel nachlesen</h2>
        <div id="reviewChapterList"></div>
    `;

    const listContainer = document.getElementById("reviewChapterList");
    
    try {
        // Load all chapters in parallel
        await ensureAllChaptersLoaded();

        // Create buttons after all chapters are loaded
        chapters.forEach(ch => {
            const questionCount = loadedChapters[ch].questions.length;
            let btn = document.createElement("button");
            btn.innerText = `${formatChapterDisplayName(ch)} (${questionCount})`;
            btn.className = "chapter-btn";
            btn.onclick = () => showChapterContent(ch);
            listContainer.appendChild(btn);
        });
    } catch(error) {
        console.error("Error loading chapters:", error);
        listContainer.innerHTML = `<p>Fehler beim Laden der Kapitel. Bitte versuchen Sie es erneut.</p>`;
    }
}

async function showChapterContent(name){
    if(!loadedChapters[name]){
        const r = await fetch(`data/${name}`);
        loadedChapters[name] = await r.json();
    }

    const chapter = loadedChapters[name];
    const displayName = formatChapterDisplayName(name);
    
    chapterReview.innerHTML = `
        <h2>${displayName}</h2>
        <button onclick="openChapterReview()" class="back-btn">Zurück zur Übersicht</button>
        <div class="chapter-content"></div>
    `;

    const content = chapterReview.querySelector('.chapter-content');
    
    chapter.questions.forEach((q, index) => {
        const qaItem = document.createElement("div");
        qaItem.className = "qa-item";
        qaItem.innerHTML = `
            <div class="qa-number">${index + 1}.</div>
            <div class="qa-details">
                <div class="qa-question">${q.question}</div>
                ${q.image ? `<img src="${q.image}" class="pictogram" alt="Frage Bild">` : ''}
                <div class="qa-answers">
                    ${q.answers.map((a, i) => `
                        <div class="qa-answer ${i === q.correctIndex ? 'qa-correct' : ''}">
                            ${i === q.correctIndex ? '✓ ' : ''}${a}
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        content.appendChild(qaItem);
    });
}

// ======= EXAM MODE ========
async function startExam(){
    try {
        await ensureAllChaptersLoaded();
    } catch(error) {
        console.error("Error loading chapters:", error);
        alert("Fehler beim Laden der Fragen. Bitte versuchen Sie es erneut.");
        return;
    }

    const allQuestions = chapters.flatMap(c => loadedChapters[c].questions);
    startQuiz(shuffle(allQuestions).slice(0,30));
}

// ======= QUIZ ========
function startQuiz(list){
    cancelPendingAnswer();
    welcome.classList.add("hidden");
    chapterSelect.classList.add("hidden");
    chapterReview.classList.add("hidden");
    result.classList.add("hidden");
    quiz.classList.remove("hidden");

    activeQuestions = shuffle(list);
    current = 0;
    correct = 0;
    userAnswers = []; // Reset user answers for new quiz
    loadQuestion();
}

function loadQuestion(){
    if(current >= activeQuestions.length){
        return showResult();
    }

    const q = activeQuestions[current];
    quiz.innerHTML = `
        <h2>Frage ${current+1} / ${activeQuestions.length}</h2>
        <div class="question">${q.question}</div>
    `;

    if(q.image){
        const img = document.createElement("img");
        img.src = q.image;
        img.className = "pictogram";
        quiz.appendChild(img);
    }

    q.answers.forEach((a,i)=>{
        let div = document.createElement("div");
        div.className = "answer";
        div.innerText = a;
        div.onclick = ()=>answer(i);
        quiz.appendChild(div);
    });
}

function answer(i){
    // Weitere Klicks ignorieren, bis die nächste Frage geladen ist
    if(answerTimer !== null) return;

    const q = activeQuestions[current];
    const answers = document.querySelectorAll(".answer");

    // Store user's answer
    userAnswers.push({
        question: q,
        userAnswerIndex: i,
        isCorrect: i === q.correctIndex
    });

    if(i === q.correctIndex){
        answers[i].classList.add("correct");
        correct++;
    } else {
        answers[i].classList.add("wrong");
        answers[q.correctIndex].classList.add("correct");
    }

    answerTimer = setTimeout(()=>{
        answerTimer = null;
        current++;
        loadQuestion();
    },700);
}

function showResult(){
    welcome.classList.add("hidden");
    quiz.classList.add("hidden");
    chapterSelect.classList.add("hidden");
    chapterReview.classList.add("hidden");
    result.classList.remove("hidden");

    const totalQuestions = activeQuestions.length;
    const percentage = Math.round((correct / totalQuestions) * 100);
    
    // Filter incorrect answers
    const incorrectAnswers = userAnswers.filter(ua => !ua.isCorrect);

    let resultHTML = `
        <h2>Ergebnis</h2>
        <p>${correct} von ${totalQuestions} richtig (${percentage}%)</p>
    `;

    // Show incorrect questions if any
    if(incorrectAnswers.length > 0){
        resultHTML += `
            <div class="incorrect-section">
                <h3>Falsch beantwortete Fragen:</h3>
                <div class="incorrect-questions">
        `;

        incorrectAnswers.forEach((ua, index) => {
            const q = ua.question;
            resultHTML += `
                <div class="incorrect-item">
                    <div class="incorrect-number">${index + 1}.</div>
                    <div class="incorrect-details">
                        <div class="incorrect-question">${q.question}</div>
                        ${q.image ? `<img src="${q.image}" class="pictogram" alt="Frage Bild">` : ''}
                        <div class="incorrect-answers">
                            ${q.answers.map((a, i) => {
                                let classes = 'incorrect-answer';
                                let prefix = '';
                                
                                if(i === q.correctIndex){
                                    classes += ' answer-correct-review';
                                    prefix = '✓ ';
                                }
                                if(i === ua.userAnswerIndex){
                                    classes += ' answer-wrong-review';
                                    prefix = '✗ ';
                                }
                                
                                return `<div class="${classes}">${prefix}${a}</div>`;
                            }).join('')}
                        </div>
                    </div>
                </div>
            `;
        });

        resultHTML += `
                </div>
            </div>
        `;
    }

    result.innerHTML = resultHTML;
}

// Fisher-Yates auf einer Kopie: gleichverteilt, und die Reihenfolge
// der geladenen Kapitel bleibt für "Kapitel nachlesen" erhalten.
function shuffle(arr){
    const copy = arr.slice();
    for(let i = copy.length - 1; i > 0; i--){
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

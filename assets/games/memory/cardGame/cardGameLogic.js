(function () {
    'use strict';

    var FACES = [];
    for (var i = 1; i <= 9; i++) FACES.push('./cards/Carte' + i + '.png');

    var board1 = document.getElementById('game-board-1');
    var board2 = document.getElementById('game-board-2');
    var countEl = document.getElementById('count');
    var hintEl = document.getElementById('hint');

    var first = null;          // première carte retournée (en attente de sa jumelle)
    var locked = false;        // vrai pendant la vérification d'une paire
    var matched = 0;

    // Mélange de Fisher-Yates
    function shuffle(array) {
        var a = array.slice();
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    function createCard(face, board) {
        var card = document.createElement('div');
        card.className = 'card';
        card.dataset.face = face;
        card.dataset.board = board.id;

        var inner = document.createElement('div');
        inner.className = 'card-inner';

        var front = document.createElement('div');
        front.className = 'front';
        var imgFront = new Image();
        imgFront.src = './cards/front.png';
        imgFront.alt = '';
        front.appendChild(imgFront);

        var back = document.createElement('div');
        back.className = 'back';
        var imgBack = new Image();
        imgBack.src = face;
        imgBack.alt = '';
        back.appendChild(imgBack);

        inner.appendChild(front);
        inner.appendChild(back);
        card.appendChild(inner);

        card.addEventListener('click', function () { onCard(card); });
        board.appendChild(card);
    }

    function onCard(card) {
        if (locked) return;
        if (card.classList.contains('flipped') || card.classList.contains('matched')) return;

        // Deuxième carte du même plateau : on change simplement de première carte
        if (first && first.dataset.board === card.dataset.board) {
            first.classList.remove('flipped');
            first = null;
        }

        card.classList.add('flipped');

        if (!first) {
            first = card;
            return;
        }

        // Une carte de chaque plateau : on vérifie si ce sont les mêmes
        var a = first, b = card;
        first = null;
        locked = true;

        setTimeout(function () {
            if (a.dataset.face === b.dataset.face) {
                a.classList.add('matched');
                b.classList.add('matched');
                matched++;
                countEl.textContent = matched + ' / ' + FACES.length;
                locked = false;
                if (matched === FACES.length) endGame();
            } else {
                a.classList.remove('flipped');
                b.classList.remove('flipped');
                setTimeout(function () { locked = false; }, 450);
            }
        }, 800);
    }

    function endGame() {
        var cards = Array.prototype.slice.call(document.querySelectorAll('.card.matched'));
        cards.forEach(function (c) { c.classList.add('glow'); });

        var delay = 700;
        cards.forEach(function (c, i) {
            setTimeout(function () { c.classList.add('disappear'); }, delay + i * 70);
        });

        // Prévient la page principale quand l'animation est finie
        setTimeout(function () {
            if (Mini.inFrame) { Mini.complete(); return; }
            var b = Mini.banner();
            b.show('Bravo !', 'Toutes les paires sont trouv\u00e9es.', 'Rejouer', function () { location.reload(); });
        }, delay + cards.length * 70 + 700);
    }

    // Deux jeux de cartes mélangés séparément
    shuffle(FACES).forEach(function (f) { createCard(f, board1); });
    shuffle(FACES).forEach(function (f) { createCard(f, board2); });
    countEl.textContent = '0 / ' + FACES.length;

    setTimeout(function () { hintEl.classList.add('gone'); }, 7000);
})();

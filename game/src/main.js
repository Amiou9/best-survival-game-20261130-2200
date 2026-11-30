// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the island. ?shot=title|day|build|night (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createGame, EVENT_DAY, EVENT_OVER, stepGame } from './game.js';
import {
  ACTION_BUILD, ACTION_CONFIRM, ACTION_CRAFT, ACTION_INTERACT, ACTION_PAUSE, ACTION_USE, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const staged = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw(staged.game, staged.screen, readBest(), null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let game = createGame(seed);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function startGame() {
    game = createGame(seed);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, build before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (game.clock.day > best) {
      best = game.clock.day;
      saveBest(best);
    }
    announce(`Game over. You survived ${game.clock.day} days. Best ${best}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    const digit = input.takeDigit();
    const click = input.takeClick();
    const cam = renderer.cameraFor(game);
    const mouse = input.mouse();
    const mouseWorld = renderer.toWorld(cam, mouse.x, mouse.y);
    const clickWorld = click ? renderer.toWorld(cam, click.x, click.y) : null;

    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }

    let confirm = !!(actions & ACTION_CONFIRM);
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (confirm) {
        startGame();
        confirm = false;
      }
    }

    if (screen === SCREEN_PLAY) {
      let controls = {
        move: input.move(),
        aim: mouseWorld,
        confirm,
        interact: !!(actions & ACTION_INTERACT),
        interactHeld: input.interactHeld(),
        use: !!(actions & ACTION_USE),
        build: !!(actions & ACTION_BUILD),
        craft: !!(actions & ACTION_CRAFT),
        digit,
        click: clickWorld,
      };
      // A click while the build menu is open places a building, not an attack.
      if (game.buildMenu) controls = { ...controls, confirm: false };
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = stepGame(game, controls, STEP);
        accumulator -= STEP;
        // One-shot inputs fire once, however many steps this frame runs.
        controls = {
          ...controls, confirm: false, interact: false, use: false,
          build: false, craft: false, digit: -1, click: null,
        };
        if (events & EVENT_DAY) announce(`Day ${game.clock.day}.`);
        if (events & EVENT_OVER) endGame();
      }
      for (const name of game.sfx) audio.play(name);
      game.sfx.length = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(game, screen, best, mouseWorld);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Isle. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

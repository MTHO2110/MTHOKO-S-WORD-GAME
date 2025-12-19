
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { fetchNewWords, getSmartHint } from './geminiService';
import { WordItem, GameState } from './types';
import { 
  Trophy, 
  RotateCcw, 
  HelpCircle, 
  Send, 
  Sparkles, 
  Gamepad2,
  Settings2,
  FastForward,
  CheckCircle2,
  ChevronRight,
  Smartphone,
  Volume2,
  VolumeX,
  Rocket
} from 'lucide-react';

// Sound Synthesis Helper
class Synth {
  ctx: AudioContext | null = null;
  enabled: boolean = true;

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } else if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  play(freq: number, type: OscillatorType = 'sine', duration: number = 0.1) {
    if (!this.enabled || !this.ctx) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) { console.warn("Audio failed", e); }
  }

  correct() {
    this.play(523.25, 'sine', 0.2); // C5
    setTimeout(() => this.play(659.25, 'sine', 0.3), 100); // E5
  }

  wrong() {
    this.play(150, 'triangle', 0.3);
  }

  tap() {
    this.play(800, 'sine', 0.05);
  }
}

const synth = new Synth();

// Fix: Define missing CATEGORIES constant for the settings menu
const CATEGORIES = ['Cosmos', 'Cyberpunk', 'Quantum', 'Nature', 'Biohazard', 'Mystic', 'Future', 'Ancient'];

const triggerHaptic = (pattern: number | number[]) => {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
};

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>({
    currentWord: null,
    scrambled: '',
    score: 0,
    level: 1,
    category: 'Cosmos',
    status: 'loading',
  });
  
  const [wordPool, setWordPool] = useState<WordItem[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [hint, setHint] = useState('');
  const [isShaking, setIsShaking] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showVictory, setShowVictory] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [appLaunched, setAppLaunched] = useState(false);

  const scrambledLetters = useMemo(() => gameState.scrambled.split(''), [gameState.scrambled]);
  
  const currentGuess = useMemo(() => 
    selectedIndices.map(idx => scrambledLetters[idx]).join(''), 
    [selectedIndices, scrambledLetters]
  );

  useEffect(() => {
    const checkOrientation = () => setIsLandscape(window.innerWidth > window.innerHeight);
    window.addEventListener('resize', checkOrientation);
    checkOrientation();
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  const shuffleWord = (word: string): string => {
    const arr = word.split('');
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const res = arr.join('').toUpperCase();
    return (res === word.toUpperCase() && word.length > 1) ? shuffleWord(word) : res;
  };

  const loadWords = useCallback(async (cat: string) => {
    setGameState(prev => ({ ...prev, status: 'loading' }));
    setShowVictory(false);
    setSelectedIndices([]);
    try {
      const words = await fetchNewWords(cat);
      if (words.length > 0) {
        setWordPool(words);
        setGameState(prev => ({
          ...prev,
          currentWord: words[0],
          scrambled: shuffleWord(words[0].word),
          status: 'playing',
          category: cat
        }));
        setHint('');
      }
    } catch (e) {
      setGameState(prev => ({ ...prev, status: 'playing' }));
    }
  }, []);

  useEffect(() => {
    loadWords(gameState.category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleNextWord = useCallback(() => {
    const nextPool = wordPool.slice(1);
    setSelectedIndices([]);
    setHint('');

    if (nextPool.length === 0) {
      setShowVictory(true);
      setGameState(prev => ({ ...prev, status: 'playing' }));
    } else {
      setWordPool(nextPool);
      setGameState(prev => ({
        ...prev,
        currentWord: nextPool[0],
        scrambled: shuffleWord(nextPool[0].word),
        status: 'playing',
        level: prev.level + 1
      }));
    }
  }, [wordPool]);

  const checkGuess = () => {
    if (!gameState.currentWord || gameState.status !== 'playing') return;
    if (currentGuess.toLowerCase() === gameState.currentWord.word.toLowerCase()) {
      synth.correct();
      triggerHaptic([15, 30, 15]);
      setGameState(prev => ({ ...prev, status: 'correct', score: prev.score + 10 }));
      setTimeout(handleNextWord, 800);
    } else {
      synth.wrong();
      triggerHaptic(60);
      setGameState(prev => ({ ...prev, status: 'wrong' }));
      setIsShaking(true);
      setTimeout(() => {
        setIsShaking(false);
        setGameState(prev => ({ ...prev, status: 'playing' }));
        setSelectedIndices([]);
      }, 500);
    }
  };

  const toggleTile = (index: number) => {
    if (gameState.status !== 'playing') return;
    synth.tap();
    if (selectedIndices.includes(index)) {
      setSelectedIndices(prev => prev.filter(i => i !== index));
    } else {
      setSelectedIndices(prev => [...prev, index]);
    }
  };

  const clearLast = () => {
    synth.tap();
    setSelectedIndices(prev => prev.slice(0, -1));
  };

  const skipWord = () => {
    if (gameState.status !== 'playing') return;
    triggerHaptic(20);
    setGameState(prev => ({ ...prev, score: Math.max(0, prev.score - 5) }));
    handleNextWord();
  };

  const revealHint = async () => {
    if (hint || !gameState.currentWord || gameState.status !== 'playing') return;
    setGameState(prev => ({ ...prev, status: 'loading' }));
    const aiHint = await getSmartHint(gameState.currentWord.word);
    setHint(aiHint);
    setGameState(prev => ({ ...prev, score: Math.max(0, prev.score - 2), status: 'playing' }));
  };

  const changeCategory = (newCat: string) => {
    setGameState(prev => ({ ...prev, category: newCat, score: 0, level: 1 }));
    loadWords(newCat);
    setShowSettings(false);
  };

  const launchGame = () => {
    synth.init();
    triggerHaptic(30);
    setAppLaunched(true);
  };

  if (isLandscape) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-950">
        <Smartphone className="w-16 h-16 text-indigo-400 mb-6 animate-bounce" />
        <h2 className="text-2xl font-black text-white mb-2 uppercase">Portrait Locked</h2>
        <p className="text-zinc-500 max-w-xs font-medium">Please rotate your device for the full Mthoko experience.</p>
      </div>
    );
  }

  if (!appLaunched) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-zinc-950/20 backdrop-blur-sm">
        <div className="w-full max-w-sm bg-zinc-900/80 border border-zinc-800 rounded-[3rem] p-12 text-center shadow-2xl">
          <div className="mb-8 p-6 bg-indigo-500/10 rounded-full inline-block animate-pulse">
            <Rocket className="w-12 h-12 text-indigo-400" />
          </div>
          <h1 className="text-3xl font-black text-white mb-4 tracking-tighter uppercase italic">Mthoko's Word Game</h1>
          <p className="text-zinc-500 text-sm font-medium mb-10 leading-relaxed">Prepare for AI-powered challenges and deep decryptions.</p>
          <button 
            onClick={launchGame}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-5 rounded-[2rem] font-black tracking-[0.2em] shadow-xl shadow-indigo-600/20 active:scale-95 transition-all text-sm"
          >
            LAUNCH ENGINE
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-start sm:justify-center p-4">
      <div className="w-full max-w-md bg-zinc-950/50 backdrop-blur-3xl border border-zinc-800/40 rounded-[3rem] shadow-2xl overflow-hidden relative flex flex-col h-[94vh] sm:h-auto sm:min-h-[720px] transition-all">
        
        {/* Header */}
        <div className="p-6 border-b border-zinc-800/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/10 rounded-2xl">
              <Gamepad2 className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-md font-black tracking-tighter text-white uppercase leading-none">MTHOKO GOLD</h1>
              <div className="flex items-center gap-1.5 mt-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></div>
                <p className="text-[9px] text-zinc-500 font-black uppercase tracking-[0.2em]">{gameState.category}</p>
              </div>
            </div>
          </div>
          <div className="flex gap-1">
            <button 
              onClick={() => { synth.enabled = !synth.enabled; setSoundEnabled(synth.enabled); triggerHaptic(5); }}
              className="p-2.5 hover:bg-zinc-900 rounded-xl transition-all active:scale-90"
            >
              {soundEnabled ? <Volume2 className="w-5 h-5 text-zinc-400" /> : <VolumeX className="w-5 h-5 text-rose-500" />}
            </button>
            <button 
              onClick={() => { triggerHaptic(10); setShowSettings(!showSettings); }}
              className="p-2.5 hover:bg-zinc-900 rounded-xl transition-all active:scale-90"
            >
              <Settings2 className="w-5 h-5 text-zinc-400" />
            </button>
          </div>
        </div>

        {/* Banner */}
        <div className="flex bg-zinc-900/30 border-b border-zinc-800/20 shrink-0">
          <div className="flex-1 p-4 border-r border-zinc-800/20 flex flex-col items-center">
            <span className="text-[9px] uppercase font-black text-zinc-600 tracking-[0.3em] mb-1">Total Score</span>
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span className="text-xl font-black text-white">{gameState.score}</span>
            </div>
          </div>
          <div className="flex-1 p-4 flex flex-col items-center">
            <span className="text-[9px] uppercase font-black text-zinc-600 tracking-[0.3em] mb-1">Word Level</span>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span className="text-xl font-black text-white">{gameState.level}<span className="text-zinc-700 text-sm font-normal ml-1">/10</span></span>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 p-6 flex flex-col items-center justify-between overflow-hidden relative">
          
          {showVictory ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center animate-in zoom-in-95">
              <div className="w-20 h-20 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center mb-6">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              </div>
              <h2 className="text-3xl font-black text-white mb-2 uppercase italic">DEPLOYMENT SUCCESS</h2>
              <p className="text-sm text-zinc-500 mb-10 max-w-[240px] leading-relaxed">Set <span className="text-indigo-400 font-bold">{gameState.category}</span> completely solved.</p>
              <button 
                onClick={() => { triggerHaptic(30); loadWords(gameState.category); }}
                className="w-full bg-white text-zinc-950 py-5 rounded-[2rem] font-black flex items-center justify-center gap-3 active:scale-95 transition-all text-lg tracking-widest"
              >
                NEW MISSION
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          ) : gameState.status === 'loading' ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-4">
              <div className="w-12 h-12 border-[3px] border-indigo-500/10 border-t-indigo-500 rounded-full animate-spin"></div>
              <p className="text-[9px] font-black text-zinc-600 uppercase tracking-[0.5em] animate-pulse">Syncing AI Core...</p>
            </div>
          ) : (
            <>
              {/* Answer Slot */}
              <div className={`w-full h-20 bg-zinc-900/40 border-2 border-dashed rounded-[2rem] flex items-center justify-center gap-1.5 transition-all overflow-hidden px-4 ${
                gameState.status === 'correct' ? 'border-emerald-500/50 bg-emerald-500/10' :
                gameState.status === 'wrong' ? 'border-rose-500/50 bg-rose-500/10' :
                isShaking ? 'animate-shake border-rose-500/30' : 'border-zinc-800/40'
              }`}>
                {currentGuess.split('').map((char, i) => (
                  <div 
                    key={i} 
                    onClick={clearLast}
                    className="w-10 h-12 bg-indigo-500/10 border border-indigo-500/20 rounded-xl flex items-center justify-center text-2xl font-black text-white shadow-xl animate-in zoom-in-50"
                  >
                    {char}
                  </div>
                ))}
                {currentGuess.length === 0 && (
                  <p className="text-zinc-600 font-black uppercase text-[10px] tracking-widest opacity-30">Selection Required</p>
                )}
              </div>

              {/* Pool */}
              <div className="w-full grid grid-cols-4 gap-3 py-10 place-items-center no-scrollbar overflow-y-auto max-h-60">
                {scrambledLetters.map((char, i) => {
                  const isSelected = selectedIndices.includes(i);
                  return (
                    <button
                      key={`${gameState.level}-${i}`}
                      disabled={isSelected || gameState.status !== 'playing'}
                      onClick={() => toggleTile(i)}
                      className={`w-14 h-16 rounded-2xl flex items-center justify-center text-3xl font-black transition-all transform active:scale-90 ${
                        isSelected 
                        ? 'bg-zinc-900/50 text-zinc-800 scale-90 border-transparent cursor-default opacity-10' 
                        : 'bg-zinc-800 border-b-[6px] border-zinc-950 text-white shadow-xl active:translate-y-[2px] active:border-b-0'
                      }`}
                      style={{ animationDelay: `${i * 0.05}s` }}
                    >
                      {char}
                    </button>
                  );
                })}
              </div>

              {/* Tools */}
              <div className="w-full space-y-4 shrink-0">
                <div className="grid grid-cols-4 gap-3">
                  <button
                    onClick={revealHint}
                    disabled={!!hint}
                    className="col-span-1 h-16 bg-zinc-900/80 border border-zinc-800/50 rounded-[2rem] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all disabled:opacity-30"
                  >
                    <HelpCircle className="w-5 h-5 text-zinc-500" />
                    <span className="text-[8px] font-black text-zinc-600 uppercase">-2 XP</span>
                  </button>
                  
                  <button
                    onClick={checkGuess}
                    disabled={currentGuess.length < 2 || gameState.status !== 'playing'}
                    className="col-span-2 h-16 bg-indigo-600 text-white rounded-[2rem] font-black flex items-center justify-center gap-3 active:scale-95 transition-all text-sm tracking-[0.2em] shadow-xl shadow-indigo-600/20 disabled:bg-zinc-800 disabled:text-zinc-600"
                  >
                    SOLVE
                    <Send className="w-4 h-4" />
                  </button>

                  <button
                    onClick={skipWord}
                    className="col-span-1 h-16 bg-zinc-900/80 border border-zinc-800/50 rounded-[2rem] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-all"
                  >
                    <FastForward className="w-5 h-5 text-zinc-500" />
                    <span className="text-[8px] font-black text-zinc-600 uppercase">-5 XP</span>
                  </button>
                </div>

                {hint && (
                  <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-[2rem] animate-in slide-in-from-bottom-2">
                    <p className="text-[8px] font-black text-indigo-400 uppercase tracking-widest mb-1 flex items-center gap-2">
                      <Sparkles className="w-3 h-3" /> INTEL DECRYPTED
                    </p>
                    <p className="text-xs font-medium text-zinc-300">"{hint}"</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 text-center shrink-0">
          <p className="text-[9px] text-zinc-700 font-black uppercase tracking-[0.5em]">MTHOKO BUILD 1.5.0 GOLD</p>
        </div>

        {/* Categories */}
        {showSettings && (
          <div className="absolute inset-0 bg-zinc-950/98 z-50 p-8 flex flex-col animate-in fade-in duration-300 backdrop-blur-3xl">
            <div className="flex items-center justify-between mb-10">
              <h2 className="text-2xl font-black text-white uppercase italic">Domains</h2>
              <button onClick={() => setShowSettings(false)} className="p-3 bg-zinc-900 rounded-2xl text-zinc-400">
                <RotateCcw className="w-6 h-6" />
              </button>
            </div>
            
            <div className="flex-1 grid grid-cols-2 gap-4 overflow-y-auto no-scrollbar">
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => changeCategory(cat)}
                  className={`py-6 rounded-[2rem] font-black text-[10px] uppercase tracking-widest border-2 transition-all ${
                    gameState.category === cat 
                      ? 'bg-indigo-600 border-indigo-400 text-white shadow-xl shadow-indigo-600/30' 
                      : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button 
                onClick={() => setShowSettings(false)}
                className="mt-6 py-5 bg-white text-zinc-950 rounded-[2rem] text-xs font-black uppercase tracking-widest active:scale-95 transition-all"
            >
                RESUME
            </button>
          </div>
        )}
      </div>
      
      <div className="mt-8 flex flex-col items-center opacity-30">
          <p className="text-[9px] text-zinc-600 font-black uppercase tracking-[0.6em]">Deployed to Global Mesh</p>
      </div>
    </div>
  );
};

export default App;

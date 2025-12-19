
export interface WordItem {
  word: string;
  hint: string;
}

export interface GameState {
  currentWord: WordItem | null;
  scrambled: string;
  score: number;
  level: number;
  category: string;
  status: 'playing' | 'loading' | 'correct' | 'wrong';
}

export enum GameAction {
  NEW_GAME = 'NEW_GAME',
  CHECK_GUESS = 'CHECK_GUESS',
  SET_CATEGORY = 'SET_CATEGORY',
  SET_LOADING = 'SET_LOADING'
}

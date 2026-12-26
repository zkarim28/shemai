import planner from './planner.js';
import body from './body.js';
import mind from './mind.js';
import growth from './growth.js';
import notes from './notes.js';
export const WIDGETS = [...planner, ...body, ...mind, ...growth, ...notes];
export const widgetById = new Map(WIDGETS.map((w) => [w.id, w]));
export const GROUPS = ['Plan', 'Body', 'Mind', 'Life', 'Growth', 'Notes'];
export const SIZES = [{ id: 'small', name: 'S' }, { id: 'wide', name: 'M' }, { id: 'tall', name: 'T' }, { id: 'large', name: 'L' }];
const make = (list) => list.map(([id, size]) => ({ id, size }));
export const PRESETS = [
  { id: 'balanced', name: 'A bit of everything', text: 'Plan, health, mood and habits together.', widgets: make([['day', 'large'], ['rings', 'small'], ['mood', 'small'], ['water', 'tall'], ['sleep', 'tall'], ['habits', 'tall'], ['tasks', 'tall'], ['steps', 'small'], ['reading', 'small'], ['streak', 'small'], ['sticky', 'small'], ['focus', 'small'], ['countdown', 'small'], ['gratitude', 'wide'], ['weekglance', 'wide']]) },
  { id: 'student', name: 'Study and work', text: 'Schedule, focus time, reading and deadlines.', widgets: make([['day', 'large'], ['focus', 'small'], ['countdown', 'small'], ['tasks', 'tall'], ['upnext', 'small'], ['reading', 'small'], ['minimonth', 'tall'], ['goals', 'tall'], ['habits', 'tall'], ['sticky', 'small'], ['list', 'tall'], ['water', 'tall'], ['streak', 'small']]) },
  { id: 'calm', name: 'Calm and gentle', text: 'Mood, rest, breathing and small wins.', widgets: make([['mood', 'wide'], ['breathe', 'wide'], ['sleep', 'tall'], ['water', 'tall'], ['journal', 'large'], ['gratitude', 'wide'], ['habits', 'tall'], ['tasks', 'tall'], ['quote', 'small'], ['sidequest', 'small'], ['people', 'tall']]) },
  { id: 'simple', name: 'Just the basics', text: 'Your day, to-dos, habits and a note.', widgets: make([['day', 'large'], ['tasks', 'tall'], ['habits', 'tall'], ['sticky', 'wide'], ['minimonth', 'tall']]) },
];

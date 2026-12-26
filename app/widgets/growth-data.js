// Starter ideas for habits, challenges and small steps. Plain data, safe to edit.
const habit = (area, icon, name, about = '', days = []) => ({ area, icon, name, about, days });
export const HABIT_IDEAS = [
  habit('body', 'glass-water', 'Drink a glass of water first thing', 'Before the coffee, not instead of it.'),
  habit('body', 'footprints', 'Walk around the block', 'Ten minutes is plenty.'),
  habit('body', 'person-standing', 'Stretch like a cat', 'Arms out, back long, slow breath.'),
  habit('body', 'moon', 'Lights out on time', 'Pick a bedtime and be a little early.'),
  habit('body', 'apple', 'Eat a piece of fruit', 'Any kind. Crunchy counts.'),
  habit('body', 'dumbbell', 'Move until warm', 'Whatever gets your heart going.', [1, 3, 5]),
  habit('body', 'sun', 'Get daylight before noon', 'A doorstep works too.'),
  habit('body', 'toothbrush', 'Floss', 'One minute, done.'),
  habit('mind', 'book-open', 'Read a few pages', 'Stop mid-chapter if you like.'),
  habit('mind', 'notebook-pen', 'Write three lines', 'What happened, how it felt, what is next.'),
  habit('mind', 'wind', 'Sit quietly for five minutes', 'Nothing to achieve.'),
  habit('mind', 'smartphone', 'Phone sleeps outside the bedroom', 'It will be fine without you.'),
  habit('mind', 'languages', 'Practice a language', 'Ten words, out loud.'),
  habit('mind', 'heart', 'Name one good thing', 'Small is best.'),
  habit('love', 'message-circle', 'Send a kind message', 'To someone who would smile.'),
  habit('love', 'coffee', 'Ten minutes together, no screens', 'Tea helps.'),
  habit('love', 'hand-heart', 'Say thank you properly', 'Say what for.'),
  habit('family', 'phone', 'Call home', 'Even a short one.', [0]),
  habit('family', 'utensils', 'Eat a meal with someone', 'At a table, if you can.'),
  habit('family', 'cat', 'Play with a pet', 'They have been waiting all day.'),
  habit('work', 'list-checks', 'Choose tomorrow’s top three', 'Then close the laptop.'),
  habit('work', 'timer', 'One quiet stretch of work', 'Door shut, one thing only.', [1, 2, 3, 4, 5]),
  habit('work', 'mail', 'Clear the inbox once', 'Once. Not all day.', [1, 2, 3, 4, 5]),
  habit('work', 'graduation-cap', 'Study for twenty minutes', 'Start with the easy page.'),
  habit('money', 'receipt', 'Write down what I spent', 'No judging, just noting.'),
  habit('money', 'piggy-bank', 'Move a little into savings', 'Any amount counts.', [5]),
  habit('money', 'salad', 'Bring lunch from home', 'Future you says thanks.', [1, 2, 3, 4, 5]),
  habit('home', 'bed', 'Make the bed', 'Two minutes to a calmer room.'),
  habit('home', 'sparkles', 'Ten-minute tidy', 'Set a timer and stop when it rings.'),
  habit('home', 'sprout', 'Water the plants', 'They droop politely when you forget.', [3, 6]),
  habit('home', 'soup', 'Wake up to a clear sink', 'Wash up before bed.'),
  habit('home', 'shirt', 'Lay out tomorrow’s clothes', 'One less morning decision.'),
  habit('fun', 'music', 'Play or sing something', 'Badly is allowed.'),
  habit('fun', 'palette', 'Make something small', 'A doodle, a loaf, a paper boat.'),
  habit('fun', 'camera', 'Take one photo', 'Something you would normally walk past.'),
  habit('fun', 'puzzle', 'Do a puzzle', 'With a warm drink nearby.'),
];

const c = (key, title, icon, days, level, area, text) => ({ key, title, icon, days, level, area, text });
export const LEVELS = [{ id: 'easy', name: 'Easy' }, { id: 'steady', name: 'Steady' }, { id: 'bold', name: 'Bold' }];
export const CHALLENGES = [
  c('window-watcher', 'Window watcher', 'cloud-sun', 7, 'easy', 'mind', 'Look at the sky for one full minute each day.'),
  c('sip-and-settle', 'Sip and settle', 'glass-water', 7, 'easy', 'body', 'Drink one glass of water before anything else.'),
  c('tiny-tidy', 'Tiny tidy', 'sparkles', 7, 'easy', 'home', 'Put five things back where they live.'),
  c('hello-again', 'Hello again', 'message-circle', 7, 'easy', 'family', 'Write to someone you have been meaning to.'),
  c('good-crumbs', 'Good crumbs', 'heart', 7, 'easy', 'mind', 'Note one nice thing, however small.'),
  c('song-a-day', 'A song a day', 'music', 7, 'easy', 'fun', 'Listen to one song you have never heard.'),
  c('long-stretch', 'The long stretch', 'person-standing', 7, 'easy', 'body', 'Stretch for three minutes before bed.'),
  c('purse-at-rest', 'Purse at rest', 'wallet', 7, 'bold', 'money', 'Buy only what you truly need for a week.'),
  c('slow-mornings', 'Slow mornings', 'sunrise', 14, 'easy', 'mind', 'Keep the first fifteen minutes free of screens.'),
  c('love-notes', 'Little love notes', 'mail', 14, 'easy', 'love', 'Tell someone one thing you like about them.'),
  c('evening-loop', 'Evening loop', 'footprints', 14, 'steady', 'body', 'Take a walk after dinner, any length.'),
  c('green-bowl', 'Something green', 'salad', 14, 'steady', 'body', 'Add a vegetable to one meal.'),
  c('first-things', 'First things first', 'target', 14, 'steady', 'work', 'Do the most important thing before noon.'),
  c('desk-reset', 'Desk reset', 'lamp', 14, 'easy', 'work', 'Leave your desk clear at the end of the day.'),
  c('penny-diary', 'Penny diary', 'receipt', 14, 'steady', 'money', 'Write down everything you spend.'),
  c('one-drawer', 'One drawer a day', 'archive', 14, 'steady', 'home', 'Sort one drawer, shelf or bag.'),
  c('sketchy', 'Sketchy fortnight', 'pencil', 14, 'steady', 'fun', 'Draw one thing in front of you.'),
  c('lamp-lit-pages', 'Lamplit pages', 'book-open', 21, 'steady', 'mind', 'Read ten pages before sleep.'),
  c('early-basket', 'Early to the basket', 'bed', 21, 'bold', 'body', 'Be in bed at the time you chose.'),
  c('strong-paws', 'Strong paws', 'dumbbell', 21, 'bold', 'body', 'Ten minutes of strength work.'),
  c('dear-diary', 'Dear evening', 'notebook-pen', 21, 'steady', 'mind', 'Write a few lines about the day.'),
  c('kitchen-cat', 'Kitchen cat', 'soup', 21, 'bold', 'home', 'Cook something at home every day.'),
  c('date-with-us', 'Ten minutes of us', 'coffee', 21, 'steady', 'love', 'Sit together with no phones for ten minutes.'),
  c('new-words', 'Thirty new words', 'languages', 30, 'steady', 'work', 'Learn and use one new word a day.'),
  c('daylight-month', 'A month of daylight', 'sun', 30, 'easy', 'body', 'Step outside before noon.'),
  c('small-savings', 'Small savings', 'piggy-bank', 30, 'steady', 'money', 'Set aside a little, even coins.'),
  c('maker-month', 'Maker’s month', 'palette', 30, 'bold', 'fun', 'Make something every day. Finished or not.'),
  c('quiet-half-hour', 'The quiet half hour', 'moon-star', 30, 'bold', 'mind', 'No screens for thirty minutes before bed.'),
  c('gather-round', 'Gather round', 'users', 30, 'steady', 'family', 'Share a meal, a call or a walk with someone.'),
  c('deep-work', 'One deep hour', 'hourglass', 30, 'bold', 'work', 'Give one hour to work that matters, uninterrupted.'),
];

/** Small first steps for the area that could use some care. */
export const TINY_STEPS = {
  body: ['Take a ten-minute walk after lunch', 'Go to bed fifteen minutes earlier tonight', 'Put a full water bottle where you sit', 'Book the check-up you keep putting off'],
  mind: ['Sit by a window with a drink for five minutes', 'Write down what is on your mind, then close the page', 'Leave your phone in another room for an hour', 'Read one chapter of something just for you'],
  love: ['Ask someone you love how they really are', 'Plan one evening together this week', 'Leave a note where they will find it', 'Do one kind thing for yourself, on purpose'],
  family: ['Send a photo to someone who would like it', 'Call a friend while you walk', 'Pick a date for the next get-together', 'Reply to the message that has been waiting'],
  work: ['Write tomorrow’s one important task on paper', 'Block one hour with no meetings', 'Finish the smallest thing on your list', 'Tidy the folder you open every day'],
  money: ['Look at your bank account once, calmly', 'Cancel one thing you no longer use', 'Move a small amount to savings', 'List the bills due this month'],
  home: ['Clear one surface completely', 'Fix the small thing you walk past every day', 'Open the windows for ten minutes', 'Fill one bag to give away'],
  fun: ['Put one thing on the calendar only because it is fun', 'Spend twenty minutes on an old hobby', 'Try the café you always pass', 'Play one game with someone'],
};
export const AREA_CATEGORY = { body: 'health', mind: 'me', love: 'family', family: 'family', work: 'work', money: 'goals', home: 'me', fun: 'fun' };

export const PICK_ICONS = ('paw-print cat sun moon star sparkles sprout flower leaf trees glass-water coffee apple salad soup cookie utensils milk pill footprints person-standing dumbbell bike waves heart heart-pulse hand-heart smile brain wind bed bath toothbrush shower-head book-open notebook-pen pencil graduation-cap languages briefcase laptop code timer clock target mail phone message-circle users wallet piggy-bank receipt house wrench shirt lamp music palette camera gamepad-2 puzzle headphones scissors mountain plane dog bird shield-check smartphone').split(' ');

const HINTS = [[/water|drink|hydrat/i, 'glass-water', 'body'], [/walk|steps|hike/i, 'footprints', 'body'], [/run|gym|work ?out|exercise|lift|train/i, 'dumbbell', 'body'], [/stretch|yoga|pilates/i, 'person-standing', 'body'], [/bike|cycl/i, 'bike', 'body'], [/swim/i, 'waves', 'body'], [/sleep|bed ?time|bed by/i, 'moon', 'body'], [/make.*bed/i, 'bed', 'home'], [/vitamin|pill|medic|tablet/i, 'pill', 'body'], [/teeth|floss|brush/i, 'toothbrush', 'body'], [/fruit|apple/i, 'apple', 'body'], [/vegetable|salad|greens/i, 'salad', 'body'], [/cook|dinner|lunch|breakfast/i, 'utensils', 'home'], [/read|book|pages/i, 'book-open', 'mind'], [/journal|write|diary/i, 'notebook-pen', 'mind'], [/meditat|breath|pray/i, 'wind', 'mind'], [/study|homework|revis/i, 'graduation-cap', 'work'], [/language|spanish|french|german|japanese|korean|arabic|duolingo/i, 'languages', 'mind'], [/code|program/i, 'code', 'work'], [/email|inbox/i, 'mail', 'work'], [/call|phone mum|phone mom/i, 'phone', 'family'], [/save|money|budget|spend/i, 'piggy-bank', 'money'], [/clean|tidy|vacuum|dust/i, 'sparkles', 'home'], [/dish|sink/i, 'soup', 'home'], [/plant|garden/i, 'sprout', 'home'], [/laundry|clothes/i, 'shirt', 'home'], [/guitar|piano|music|sing|practice/i, 'music', 'fun'], [/draw|paint|art/i, 'palette', 'fun'], [/skin|shower|bath/i, 'bath', 'body'], [/cat|litter/i, 'cat', 'home'], [/dog/i, 'dog', 'home'], [/screen|phone/i, 'smartphone', 'mind']];
/** A fitting icon and area for a habit someone typed. */
export function guessHabit(name) { const h = HINTS.find(([re]) => re.test(name)); return { icon: h?.[1] ?? 'paw-print', area: h?.[2] ?? 'mind' }; }

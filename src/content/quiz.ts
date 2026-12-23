// The CareerGuide demo: five questions about me, and where on this site each one is answered.
export interface Item {
  ask: string;
  options: string[];
  /** Index of the right option. */
  right: number;
  fact: string;
  stop: { title: string; where: string; href: string };
}

export const quiz: Item[] = [
  {
    ask: 'What am I building at RotoAI?',
    options: ['A chatbot for customer support', 'Models that predict machine faults', 'Software for self-driving cars'],
    right: 1,
    fact: 'They are neural networks that know some physics, plus the desktop app around them.',
    stop: { title: 'Put a machine out of balance', where: 'RotoAI section', href: '/#rotoai' },
  },
  {
    ask: 'A feature needs a database table, an API and a page. How much of it can I build?',
    options: ['The page', 'The API and the table', 'All of it, and the AWS setup'],
    right: 2,
    fact: 'I use PostgreSQL, Node.js and React, and host on AWS.',
    stop: { title: 'Publish a page and send it visitors', where: 'Full stack section', href: '/#fullstack' },
  },
  {
    ask: 'Which of these did I win?',
    options: ['ICE Day Hackathon 2025', 'NASA Pale Blue Dot Challenge 2024', 'Hack-Utsav 2024'],
    right: 0,
    fact: 'ICE Day was 1st of 20 teams. Hack-Utsav was 2nd of 100, and NASA was an honourable mention.',
    stop: { title: 'See how each project did', where: 'Resume, projects', href: '/resume#r-proj' },
  },
  {
    ask: 'What did my degree specialise in?',
    options: ['Cyber security', 'Artificial intelligence, with IBM', 'Electronics'],
    right: 1,
    fact: 'It is a B.Tech in computer science, finished in 2026 with a CGPA of 8.44.',
    stop: { title: 'Check my degree and IBM badge', where: 'Background section', href: '/#background' },
  },
  {
    ask: 'What makes a physics-informed neural network different?',
    options: ['It has to obey known physics too', 'It needs no data at all', 'It only works on images'],
    right: 0,
    fact: 'The known law fills the gaps when readings are few and noisy.',
    stop: { title: 'Train a network that knows physics', where: 'Blog post', href: '/blog/a-network-that-knows-physics' },
  },
];

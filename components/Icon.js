const paths = {
back:'M15 4l-8 8 8 8',close:'M5 5l14 14M19 5L5 19',heart:'M12 21.5C5 15.6 2 12.4 2 8.2a5.4 5.4 0 0 1 10-2.8 5.4 5.4 0 0 1 10 2.8c0 4.2-3 7.4-10 13.3z',play:'M6 3l15 9-15 9z',more:'M5 12h.01M12 12h.01M19 12h.01',filter:'M4 7h16M7 12h10M10 17h4',shuffle:'M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3',incognito:'M3 11h18M6.5 11l1.5-6h8l1.5 6M10 16.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM10 16c1-1 3-1 4 0',
// profile blocks
live:'M3 8h4l2-3h6l2 3h4v11H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',outfit:'M12 7a2.5 2.5 0 1 1 2-4M12 7v2L2 17a1.5 1.5 0 0 0 1 3h18a1.5 1.5 0 0 0 1-3L12 9',music:'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',prompt:'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',movies:'M3 9h18v11H3zM3 9l2-5 16 1-1 4M9 4.5L7.5 9M15 5l-1.5 4',books:'M4 4h6v16H4zM10 4h5v16h-5zM15.5 5l4-1 3 15-4 1z',places:'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',gallery:'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16.5 8.5v.01',info:'M3 5h18v14H3zM7 15c0-3 5-3 5 0M9.5 10.5v.01M15 10h3M15 14h3',social:'M10 14a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l1-1',poke:'M12 21.5C5 15.6 2 12.4 2 8.2a5.4 5.4 0 0 1 10-2.8 5.4 5.4 0 0 1 10 2.8c0 4.2-3 7.4-10 13.3z',
// sign-up steps
mail:'M3 5h18v14H3zM3 7l9 7 9-7',code:'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M12 18h.01',lock:'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',cake:'M4 21h16M5 21v-9h14v9M12 8v4M12 4v.5M5 15c2.3 2 4.7 2 7 0s4.7-2 7 0',person:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21c0-4 3.5-6 8-6s8 2 8 6',text:'M4 5h16v14H4zM8 10h8M8 14h5',ruler:'M8 3h8v18H8zM8 7h3M8 11h4M8 15h3',star:'M12 3l2.2 6.6L21 12l-6.8 2.4L12 21l-2.2-6.6L3 12l6.8-2.4z',compass:'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM15.5 8.5l-2 5-5 2 2-5z',pin:'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 10h.01',eye:'M2 12c4-7 16-7 20 0-4 7-16 7-20 0zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',people:'M12 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM3 19c0-3 2.5-5 6-5s6 2 6 5M16 6a3 3 0 0 1 0 6M17 14c2.5.3 4 2 4 5',shield:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',bell:'M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 22h4',
// facts on a profile
work:'M3 8h18v12H3zM9 8V5h6v3M3 13h18',language:'M4 5h16v11H11l-5 4v-4H4z',drink:'M6 3h12l-2 8a4 4 0 0 1-8 0zM12 15v6M8 21h8',smoke:'M3 15h13v4H3zM19 15v4M18 11c0-3-4-2-4-6',globe:'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM3 12h18M12 3c4 5 4 13 0 18M12 3c-4 5-4 13 0 18',school:'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0'}

export default function Icon({ name, filled, className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="20" height="20" fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'} strokeWidth={name === 'more' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

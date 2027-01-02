import Link from 'next/link'

// The floating menu at the bottom. Each icon has a back shape, a front shape and a small detail.
const tabs = [
{link:'/discover',name:'Discover',back:<rect x="2.6" y="5" width="12" height="15" rx="4" transform="rotate(-12 8.6 12.5)" />,front:<rect x="8.6" y="4.5" width="13" height="16" rx="4.3" />,detail:<path d="M15.1 15.3c-2-1.3-3-2.3-3-3.6a1.6 1.6 0 0 1 3-.8 1.6 1.6 0 0 1 3 .8c0 1.3-1 2.3-3 3.6z" />},
{link:'/matches',name:'Matches',back:<path d="M8.2 15.6C4.2 12.8 2.2 10.7 2.2 8a3.7 3.7 0 0 1 6-2.6A3.7 3.7 0 0 1 14.2 8c0 2.7-2 4.8-6 7.6z" />,front:<path d="M14.6 20.8c-4.7-3.2-7-5.7-7-8.7a4 4 0 0 1 7-2.5 4 4 0 0 1 7 2.5c0 3-2.3 5.5-7 8.7z" />},
{link:'/messages',name:'Messages',back:<path d="M8.5 3h4A6.5 6.5 0 0 1 12.5 16H7.5l-3.3 2.2c-.7.5-1.5 0-1.4-.8l.3-3.2A6.5 6.5 0 0 1 8.5 3z" />,front:<path d="M12.5 7.5h4a5.9 5.9 0 0 1 4.3 9.9l.4 2.9c.1.8-.7 1.3-1.4.9l-2.7-1.7h-4.6a6 6 0 0 1 0-12z" />,detail:<><rect x="10.5" y="11.3" width="8" height="1.7" rx=".85" /><rect x="10.5" y="14.4" width="5" height="1.7" rx=".85" /></>},
{link:'/me',name:'Me',back:<path d="M12 12.5c5 0 8.5 2.7 8.5 5.9 0 1.9-1.5 3.1-3.5 3.1H7c-2 0-3.5-1.2-3.5-3.1 0-3.2 3.5-5.9 8.5-5.9z" />,front:<circle cx="12" cy="7.8" r="5.3" />}]

export default function MenuBar({ active, user }) {
  function hasNews(name) {
    if (name === 'Matches') return user.likes.length > 0
    if (name === 'Messages') return user.chats.some((chat) => chat.unread > 0)
    return false
  }

  return (
    <nav className="tabs">
      {tabs.map((tab) => (
        <Link key={tab.name} href={tab.link} aria-current={tab.name === active ? 'page' : undefined}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><g className="k0">{tab.back}</g><g className="k1">{tab.front}</g><g className="k2">{tab.detail}</g></svg>
          {hasNews(tab.name) && <i className="dot"></i>}
          <span>{tab.name}</span>
        </Link>
      ))}
    </nav>
  )
}

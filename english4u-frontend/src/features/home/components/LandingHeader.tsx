import { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { isTokenExpired } from '@/apis/axios.instance'
import { ROUTE_PATHS } from '@/constants/route-paths'
import { LANDING_NAV_LINKS } from '../constants/home.constants'

export function LandingHeader() {
    const { pathname } = useLocation()
    const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 20)
    const isLoggedIn = !isTokenExpired()

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 20)
        onScroll()
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [pathname])

    // Subpages (Privacy, About, Contact, News, Terms) always keep frosted backdrop so text never bleeds through
    const isHome = pathname === ROUTE_PATHS.HOME
    const showFrostedHeader = scrolled || !isHome

    const isActiveLink = (href: string) => {
        if (href === ROUTE_PATHS.HOME) return pathname === ROUTE_PATHS.HOME
        return pathname === href || pathname.startsWith(`${href}/`)
    }

    return (
        <header
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                right: 0,
                zIndex: 1000,
                transition: 'all 0.25s cubic-bezier(0.4,0,0.2,1)',
                background: showFrostedHeader ? 'rgba(255,255,255,0.92)' : 'transparent',
                backdropFilter: showFrostedHeader ? 'blur(20px)' : 'none',
                WebkitBackdropFilter: showFrostedHeader ? 'blur(20px)' : 'none',
                borderBottom: showFrostedHeader ? '1px solid rgba(19,125,197,0.12)' : '1px solid transparent',
                boxShadow: scrolled ? '0 4px 24px rgba(13,27,42,0.08)' : 'none',
            }}
        >
            <div className="container-app" style={{ display: 'flex', alignItems: 'center', height: 68, gap: 32, padding: '0 24px' }}>
                <Link to={ROUTE_PATHS.HOME} style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', flexShrink: 0 }}>
                    <img
                        src="/logo/Logo.png"
                        alt="English4U Logo"
                        style={{
                            width: 42,
                            height: 42,
                            objectFit: 'contain'
                        }}
                    />
                    <span style={{
                        fontSize: '1.4rem',
                        fontWeight: 800,
                        color: '#0f172a',
                        letterSpacing: '-0.02em',
                        display: 'flex',
                        alignItems: 'center'
                    }}>
                        English<span style={{ color: '#2563eb' }}>4U</span>
                    </span>
                </Link>
                <nav style={{ flex: 1, display: 'flex', justifyContent: 'center', gap: 4 }}>
                    {LANDING_NAV_LINKS.map((link) => {
                        const active = isActiveLink(link.href)
                        return (
                            <Link
                                key={link.label}
                                to={link.href}
                                style={{
                                    textDecoration: 'none',
                                    padding: '6px 16px',
                                    fontSize: '0.9375rem',
                                    fontWeight: active ? 600 : 500,
                                    color: active ? 'var(--color-primary)' : 'var(--color-text-secondary)',
                                    background: active ? 'var(--color-primary-light)' : 'transparent',
                                    borderRadius: 8,
                                    transition: 'all 0.2s'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.color = 'var(--color-primary)'
                                    e.currentTarget.style.background = 'var(--color-primary-light)'
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.color = active ? 'var(--color-primary)' : 'var(--color-text-secondary)'
                                    e.currentTarget.style.background = active ? 'var(--color-primary-light)' : 'transparent'
                                }}
                            >{link.label}</Link>
                        )
                    })}
                </nav>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                    {isLoggedIn ? (
                        <Link
                            to={ROUTE_PATHS.APP_ROOT}
                            style={{ background: '#2267e7ff', border: 'none', padding: '6px 18px', fontSize: '0.9375rem', fontWeight: 600, color: '#fff', cursor: 'pointer', borderRadius: 8, transition: 'all 0.2s', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                            Vào học ngay 🚀
                        </Link>
                    ) : (
                        <>
                            <Link to={ROUTE_PATHS.LOGIN} style={{ background: 'none', border: 'none', padding: '6px 14px', fontSize: '0.9375rem', fontWeight: 500, color: '#2267e7ff', cursor: 'pointer', borderRadius: 8, transition: 'color 0.2s', textDecoration: 'none' }}
                            >Đăng nhập</Link>
                            <Link to={ROUTE_PATHS.REGISTER} style={{ background: '#2267e7ff', border: 'none', padding: '6px 14px', fontSize: '0.9375rem', fontWeight: 500, color: '#fff', cursor: 'pointer', borderRadius: 8, transition: 'color 0.2s', textDecoration: 'none' }}
                            >Đăng ký</Link>
                        </>
                    )}
                </div>
            </div>
        </header>
    )
}

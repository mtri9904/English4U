import { Dropdown } from 'antd'
import { MenuOutlined } from '@ant-design/icons'
import { useLayoutEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { isTokenExpired } from '@/apis/axios.instance'
import { ROUTE_PATHS as paths } from '@/constants/route-paths'
import { LANDING_NAV_LINKS } from '../constants/home.constants'
import './landing.css'

export function Brand() {
    return <Link to="/" className="e4-brand" aria-label="English4U – Trang chủ">
        <img src="/logo/Logo.png" alt="" width={40} height={40} />
        <span>English<b>4U</b></span>
    </Link>
}

export function LandingHeader() {
    const guest = isTokenExpired()
    const navRef = useRef<HTMLElement>(null)
    const { pathname } = useLocation()

    useLayoutEffect(() => {
        const nav = navRef.current
        if (!nav) return
        const active = nav.querySelector<HTMLAnchorElement>('a[aria-current="page"]')
        if (!active) {
            nav.style.removeProperty('--tab-width')
            nav.style.removeProperty('--tab-left')
            return
        }

        function alignIndicator() {
            if (!nav || !active || !nav.offsetWidth) return
            const rect = active.getBoundingClientRect()
            nav.style.setProperty('--tab-left', `${rect.left - nav.getBoundingClientRect().left}px`)
            nav.style.setProperty('--tab-width', `${rect.width}px`)
        }
        alignIndicator()
        const observer = new ResizeObserver(alignIndicator)
        observer.observe(nav)
        nav.querySelectorAll('a').forEach(link => observer.observe(link))
        return () => observer.disconnect()
    }, [pathname])

    return (
        <header className="e4-header">
            <div className="container-app">
                <Brand />
                <nav ref={navRef} aria-label="Điều hướng chính">
                    {LANDING_NAV_LINKS.map(link => <NavLink key={link.href} to={link.href}>{link.label}</NavLink>)}
                </nav>
                <div className="e4-account">
                    {guest && <Link to={paths.LOGIN}>Đăng nhập</Link>}
                    <Link className="e4-primary" to={guest ? paths.REGISTER : paths.APP_ROOT}>
                        {guest ? 'Đăng ký' : 'Vào học'}
                    </Link>
                    <Dropdown trigger={['click']} menu={{ items: LANDING_NAV_LINKS.map(link => ({
                        key: link.href, label: <Link to={link.href}>{link.label}</Link>,
                    })) }}>
                        <button className="e4-menu" aria-label="Mở menu"><MenuOutlined /></button>
                    </Dropdown>
                </div>
            </div>
        </header>
    )
}

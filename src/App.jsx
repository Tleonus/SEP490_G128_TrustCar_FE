import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { ConfigProvider, App as AntdApp, theme } from 'antd'
import viVN from 'antd/locale/vi_VN.js'
import AppRouter from './router/AppRouter'
import { useThemeStore } from './store/useThemeStore'

function App() {
  const mode = useThemeStore((state) => state.mode)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode)
  }, [mode])

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        algorithm: mode === 'dark' ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: mode === 'dark' ? '#f59e0b' : '#18181b',
          colorInfo: '#0f766e',
          colorLink: mode === 'dark' ? '#fbbf24' : '#0f172a',
          borderRadius: 12,
          fontFamily:
            "'Be Vietnam Pro', 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
        },
        components: {
          Button: {
            fontWeight: 700,
            primaryColor: mode === 'dark' ? '#111827' : '#ffffff',
            borderRadius: 12,
          },
        },
      }}
    >
      <AntdApp>
        <BrowserRouter>
          <AppRouter />
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  )
}

export default App

// Los estilos del campo de teléfono con la bandera y la lista de países (/15min). Next solo deja
// importar CSS global acá, así que vive en este archivo aunque lo use una sola página.
import "intl-tel-input/styles";
import { ThemeProvider } from "styled-components";
import GlobalStyles from "../src/styles/GlobalStyles";
import theme from "../src/styles/theme";
import i18n from "../src/i18n";
import Head from "next/head";
import NavBar from "../src/components/NavBar/NavBar";
import Footer from "../src/components/Footer/Footer";
import ScrollTop from "../src/components/ScrollTop/ScrollTop";
import styled from "styled-components";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";

// import { FaWhatsapp  } from "react-icons/fa";

const Layout = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
`;

const Main = styled.main`
  flex: 1;
`;

const Loader = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 5px;
  background-color: ${({ theme }) => theme.colors.accent};
  animation: loader-animation 1s infinite;
  z-index: 9999;

  @keyframes loader-animation {
    0% {
      width: 0;
    }
    50% {
      width: 50%;
    }
    100% {
      width: 100%;
    }
  }
`;

const FloatingWhatsAppButton = styled.a`
  position: fixed;
  bottom: 20px;
  right: 20px;
  width: 60px;
  height: 60px;
  background-color: #25d366;
  border-radius: 50%;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  cursor: pointer;
  color: white;

  &:hover {
    transform: scale(1.1);
    transition: transform 0.2s ease-in-out;
  }

  svg {
    width: 30px;
    height: 30px;
  }
`;

export default function MyApp({ Component, pageProps }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // El idioma sale de la dirección (/ es español, /en es inglés). Se fija antes de dibujar
  // para que el servidor y el navegador muestren lo mismo.
  const locale = router.locale === "en" ? "en" : "es";
  if (i18n.language !== locale) i18n.changeLanguage(locale);

  useEffect(() => {
    const handleStart = () => {
      setLoading(true);
    };
    const handleComplete = () => setLoading(false);

    router.events.on("routeChangeStart", handleStart);
    router.events.on("routeChangeComplete", handleComplete);
    router.events.on("routeChangeError", handleComplete);

    return () => {
      router.events.off("routeChangeStart", handleStart);
      router.events.off("routeChangeComplete", handleComplete);
      router.events.off("routeChangeError", handleComplete);
    };
  }, [router]);

  const isStandalone = router.pathname === "/labsmail";
  // El embudo de devs va sin navbar ni footer: es una landing de conversión,
  // no una sección del sitio (pero sí necesita el theme y los estilos globales).
  // /dia-uno tampoco: es el panel privado del 1 a 1, se entra con clave y no es una página del
  // sitio. Con la navbar arriba parecía una sección pública y el footer le ofrecía los servicios
  // a alguien que ya compró.
  const sinChrome = router.pathname.startsWith("/devs") || router.pathname.startsWith("/apply") || router.pathname === "/preguntas" || router.pathname === "/hola" || router.pathname === "/comprar" || router.pathname === "/dia-uno" || router.pathname === "/15min";

  if (isStandalone) {
    return (
      <>
        <Head>
          <meta name="viewport" content="width=device-width, initial-scale=1" />
        </Head>
        <Component {...pageProps} />
      </>
    );
  }

  return (
    <ThemeProvider theme={theme}>
      <GlobalStyles />
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </Head>
      <Layout>
        {!sinChrome && <NavBar alternates={pageProps.alternates} />}
        {loading && <Loader />}
        <Main>
          <Component {...pageProps} />
        </Main>
        {!sinChrome && <Footer />}
        {!sinChrome && <ScrollTop />}
        {/* <FloatingWhatsAppButton
          href="https://wa.me/+5491123485638"
          target="_blank"
          rel="noopener noreferrer"
        >
        <FaWhatsapp size={40} color="white" />
        </FloatingWhatsAppButton> */}
      </Layout>
    </ThemeProvider>
  );
}

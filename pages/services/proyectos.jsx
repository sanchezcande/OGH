import React from "react";
import Link from "next/link";
import styled from "styled-components";
import SEO from "../../src/components/SEO/SEO";
import ClosingCall from "../../src/components/ClosingCall/ClosingCall";
import {
  Body,
  Button,
  Display,
  Eyebrow,
  H2,
  H3,
  Lead,
  Page,
  Reveal,
  Section,
  Small,
  TextLink,
  Wrap,
  color,
  mq,
  useLang,
} from "../../src/styles/kit";

// La otra mitad de lo que hace OGH: cuando no hace falta sumar a nadie al equipo, sino que algo
// quede hecho. Esta pagina no va en el menu: se entra por el footer, a proposito, para que la home
// siga vendiendo contratacion y no se diluya el mensaje (decidido con la duena el 04/12/2026).
//
// Nada de cifras, plazos ni precios. Los dos productos que se nombran (PropBot y LabsMail) son
// propios y ya estan descritos con las mismas palabras en la home.
const COPY = {
  es: {
    seo: {
      title: "Proyectos y automatizaciones a medida | OpenGateHub",
      description:
        "Cuando no necesitás contratar a nadie y necesitás que algo esté hecho: productos, módulos y automatizaciones con alcance acordado antes de empezar.",
    },
    hero: {
      eyebrow: "Proyectos y automatizaciones",
      title: "Cuando no necesitás contratar a nadie, necesitás que esté hecho.",
      lead: "Tenés algo concreto que tiene que existir y una fecha, no un puesto abierto. Eso lo construimos nosotros.",
      cta: "Agendá tu llamada gratis",
      note: "Gratis, 20 minutos. Tomamos pocos proyectos a la vez.",
    },
    scope: {
      eyebrow: "Qué entra acá",
      title: "Tres cosas que no se arreglan contratando",
      items: [
        {
          name: "Un producto que tiene que salir",
          text: "Un e-commerce, un CRM a medida, una plataforma interna. Algo que hoy no existe y tiene que estar funcionando.",
        },
        {
          name: "Un módulo que tu equipo no va a llegar a hacer",
          text: "Una integración, un dashboard, una API. Está en la lista desde hace meses y siempre entra algo más urgente.",
        },
        {
          name: "Algo con IA que no sabés si es posible",
          text: "Lo probamos chico y te decimos qué se puede, antes de que inviertas en un equipo para averiguarlo.",
        },
      ],
    },
    automation: {
      eyebrow: "Automatizaciones",
      title: "Qué parte de tu semana se la lleva algo que no tendría que hacer una persona",
      intro:
        "Casi todos los equipos tienen una tarea que se repite todos los días y que nadie toca porque siempre fue así. Suele ser lo más fácil de sacar y lo que más tiempo devuelve.",
      items: [
        "Pasar los mismos datos de un sistema a otro, a mano",
        "Contestar las mismas diez preguntas todos los días",
        "Armar el mismo reporte cada lunes",
        "Cargar uno por uno los pedidos que llegan por mail",
        "Leer las postulaciones que entran para ver cuál sirve",
        "Acordarse de avisar que algo venció",
      ],
      outro:
        "Dos que construimos para nosotros: un chatbot que contesta consultas de inmobiliarias en 5 segundos las 24 horas, y un motor de cold email que investiga cada prospecto antes de escribirle.",
      links: [
        { label: "PropBot", href: "https://propbot.cc" },
        { label: "LabsMail", href: "/labsmail" },
      ],
    },
    process: {
      eyebrow: "Cómo funciona",
      title: "El número lo sabés antes de empezar",
      steps: [
        { title: "La llamada", text: "20 minutos, gratis. Nos contás qué tiene que existir y para cuándo." },
        { title: "El alcance por escrito", text: "Qué entra, qué no entra y cuánto sale. Antes de que pagues nada." },
        { title: "Lo construimos", text: "Lo ves funcionando cada semana, no al final." },
        { title: "Te lo entregamos", text: "Con el código y la documentación." },
      ],
    },
    why: {
      eyebrow: "Por qué con nosotros",
      title: "Lo construye el mismo equipo que entrevista developers senior",
      items: [
        "El que programa acá es ingeniero, no reclutador. Es la misma gente que evalúa a los developers que presentamos.",
        "El alcance y el número los sabés antes de empezar, así no aparecen a mitad de camino.",
        "Si después querés a alguien adentro de tu equipo, ya conocemos tu código.",
      ],
    },
    faq: {
      eyebrow: "Preguntas",
      title: "Lo que nos preguntan antes de empezar",
      items: [
        {
          q: "Cuánto sale?",
          a: "Depende del alcance. Después de la llamada te pasamos por escrito qué entra, qué no entra y el número.",
        },
        {
          q: "En cuánto tiempo está?",
          a: "Depende de lo que haya que construir. El plazo te lo decimos junto con el alcance, antes de empezar.",
        },
        { q: "El código es mío?", a: "Sí. Te lo entregamos con la documentación." },
        {
          q: "Hacen proyectos chicos?",
          a: "Sí, si está claro qué tiene que existir. Las automatizaciones suelen ser las más chicas y las que más tiempo devuelven.",
        },
        {
          q: "Y si después quiero a alguien adentro del equipo?",
          a: "Esa es la otra mitad de lo que hacemos: buscar y entrevistar developers senior. Y para entonces ya conocemos tu código.",
          link: { label: "Cómo contratamos developers", href: "/services/staff-augmentation" },
        },
      ],
      link: "Ver todas las preguntas",
    },
    closing: {
      title: "Antes de construirlo, hablemos 20 minutos.",
      text: "Es gratis y sin compromiso. Nos contás qué tiene que existir y te decimos si lo podemos hacer, qué entra y qué no. Aunque después no trabajemos juntos, te vas con el alcance claro.",
      scarcity: "Tomamos pocos proyectos a la vez.",
    },
  },
  en: {
    seo: {
      title: "Custom Projects and Automation | OpenGateHub",
      description:
        "For when you don't need to hire anyone and you need something finished: products, modules and automations with the scope agreed before we start.",
    },
    hero: {
      eyebrow: "Projects and automation",
      title: "When you don't need to hire anyone, you need it done.",
      lead: "You have something specific that has to exist, and a date. Not an open role. We build that.",
      cta: "Book your free call",
      note: "Free, 20 minutes. We take on few projects at a time.",
    },
    scope: {
      eyebrow: "What belongs here",
      title: "Three things hiring doesn't fix",
      items: [
        {
          name: "A product that has to ship",
          text: "An e-commerce site, a custom CRM, an internal platform. Something that doesn't exist yet and has to be running.",
        },
        {
          name: "A module your team won't get to",
          text: "An integration, a dashboard, an API. It has been on the list for months and something more urgent always comes first.",
        },
        {
          name: "Something with AI you're not sure is possible",
          text: "We test it small and tell you what can be done, before you invest in a team to find out.",
        },
      ],
    },
    automation: {
      eyebrow: "Automation",
      title: "Which part of your week goes to something a person shouldn't be doing",
      intro:
        "Almost every team has a task that repeats every day and that nobody touches because it has always been that way. It is usually the easiest one to remove and the one that gives back the most time.",
      items: [
        "Moving the same data from one system to another by hand",
        "Answering the same ten questions every day",
        "Building the same report every Monday",
        "Entering orders one by one from the inbox",
        "Reading every application that comes in to see which ones fit",
        "Remembering to tell someone that something expired",
      ],
      outro:
        "Two we built for ourselves: a chatbot that answers real estate enquiries in 5 seconds around the clock, and a cold email engine that researches every prospect before writing to them.",
      links: [
        { label: "PropBot", href: "https://propbot.cc" },
        { label: "LabsMail", href: "/labsmail" },
      ],
    },
    process: {
      eyebrow: "How it works",
      title: "You know the number before we start",
      steps: [
        { title: "The call", text: "20 minutes, free. You tell us what has to exist and by when." },
        { title: "The scope in writing", text: "What's in, what's out and what it costs. Before you pay anything." },
        { title: "We build it", text: "You see it working every week, not at the end." },
        { title: "We hand it over", text: "With the code and the documentation." },
      ],
    },
    why: {
      eyebrow: "Why us",
      title: "Built by the same team that interviews senior developers",
      items: [
        "The people writing the code here are engineers, not recruiters. They are the same ones who evaluate the developers we present.",
        "You know the scope and the number before we start, so neither shows up halfway through.",
        "If you later want someone inside your team, we already know your codebase.",
      ],
    },
    faq: {
      eyebrow: "Questions",
      title: "What people ask before starting",
      items: [
        {
          q: "How much does it cost?",
          a: "It depends on the scope. After the call we send you in writing what's in, what's out and the number.",
        },
        {
          q: "How long does it take?",
          a: "It depends on what has to be built. We give you the timeline together with the scope, before we start.",
        },
        { q: "Do I own the code?", a: "Yes. We hand it over with the documentation." },
        {
          q: "Do you take small projects?",
          a: "Yes, as long as it's clear what has to exist. Automations tend to be the smallest ones and the ones that give back the most time.",
        },
        {
          q: "What if I later want someone inside the team?",
          a: "That's the other half of what we do: finding and interviewing senior developers. And by then we already know your codebase.",
          link: { label: "How we hire developers", href: "/services/staff-augmentation" },
        },
      ],
      link: "See all questions",
    },
    closing: {
      title: "Before you build it, let's talk for 20 minutes.",
      text: "It's free, with no commitment. Tell us what has to exist and we'll tell you whether we can build it, what's in and what's out. Even if we don't end up working together, you'll leave with the scope clear.",
      scarcity: "We take on few projects at a time.",
    },
  },
};

const serviceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Custom software projects and automation",
  serviceType: "Custom software development",
  description:
    "Fixed-scope software projects and workflow automation, built by the same engineers who interview senior developers. Scope and price agreed before the work starts.",
  provider: {
    "@type": "Organization",
    name: "OpenGateHub",
    url: "https://www.opengatehub.com",
  },
};

const pad = (i) => String(i + 1).padStart(2, "0");

export default function ProyectosPage() {
  const copy = COPY[useLang()];

  return (
    <Page>
      <SEO title={copy.seo.title} description={copy.seo.description}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceSchema) }} />
      </SEO>

      {/* Titular */}
      <Hero>
        <Wrap>
          <Eyebrow>{copy.hero.eyebrow}</Eyebrow>
          <HeroTitle>{copy.hero.title}</HeroTitle>
          <Lead style={{ marginTop: 28, maxWidth: "58ch" }}>{copy.hero.lead}</Lead>
          <Actions>
            <Button as={Link} href="/contact-us" $block>
              {copy.hero.cta}
            </Button>
            <Small>{copy.hero.note}</Small>
          </Actions>
        </Wrap>
      </Hero>

      {/* Qué entra acá */}
      <Section $tone="alt">
        <Wrap>
          <Reveal>
            <Eyebrow>{copy.scope.eyebrow}</Eyebrow>
            <H2>{copy.scope.title}</H2>
          </Reveal>
          <Cards as={Reveal}>
            {copy.scope.items.map((item) => (
              <Card key={item.name}>
                <H3>{item.name}</H3>
                <Body>{item.text}</Body>
              </Card>
            ))}
          </Cards>
        </Wrap>
      </Section>

      {/* Automatizaciones */}
      <Section $tone="ink">
        <Wrap>
          <Split as={Reveal}>
            <div>
              <Eyebrow $onInk>{copy.automation.eyebrow}</Eyebrow>
              <H2>{copy.automation.title}</H2>
              <Lead $onInk style={{ marginTop: 24 }}>
                {copy.automation.intro}
              </Lead>
            </div>
            <div>
              <Examples>
                {copy.automation.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </Examples>
              <Body $onInk style={{ marginTop: 28 }}>
                {copy.automation.outro}
              </Body>
              <LinkRow>
                {copy.automation.links.map((link) => (
                  <TextLink
                    key={link.href}
                    as={link.href.startsWith("http") ? "a" : Link}
                    href={link.href}
                    $onInk
                    {...(link.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                  >
                    {link.label} <span aria-hidden="true">↗</span>
                  </TextLink>
                ))}
              </LinkRow>
            </div>
          </Split>
        </Wrap>
      </Section>

      {/* Cómo funciona */}
      <Section>
        <Wrap>
          <Reveal>
            <Eyebrow>{copy.process.eyebrow}</Eyebrow>
            <H2>{copy.process.title}</H2>
          </Reveal>
          <Steps>
            {copy.process.steps.map((step, i) => (
              <Reveal as="li" key={step.title}>
                <div>
                  <span>{pad(i)}</span>
                  <H3>{step.title}</H3>
                </div>
                <Body>{step.text}</Body>
              </Reveal>
            ))}
          </Steps>
        </Wrap>
      </Section>

      {/* Por qué con nosotros */}
      <Section $tone="alt">
        <Wrap>
          <Split as={Reveal}>
            <div>
              <Eyebrow>{copy.why.eyebrow}</Eyebrow>
              <H2>{copy.why.title}</H2>
            </div>
            <Reasons>
              {copy.why.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </Reasons>
          </Split>
        </Wrap>
      </Section>

      {/* Preguntas */}
      <Section>
        <Wrap>
          <Split $align="stretch">
            <Reveal>
              <Sticky>
                <Eyebrow>{copy.faq.eyebrow}</Eyebrow>
                <H2>{copy.faq.title}</H2>
                <TextLink as={Link} href="/faqs" style={{ marginTop: 28 }}>
                  {copy.faq.link} <span aria-hidden="true">→</span>
                </TextLink>
              </Sticky>
            </Reveal>
            <Faq as={Reveal}>
              {copy.faq.items.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <div>
                    <Body>{item.a}</Body>
                    {item.link && (
                      <TextLink as={Link} href={item.link.href}>
                        {item.link.label} <span aria-hidden="true">→</span>
                      </TextLink>
                    )}
                  </div>
                </details>
              ))}
            </Faq>
          </Split>
        </Wrap>
      </Section>

      <ClosingCall
        title={copy.closing.title}
        text={copy.closing.text}
        scarcity={copy.closing.scarcity}
        secondary={null}
      />
    </Page>
  );
}

/* ───────── Estilos propios de la página ───────── */

const Hero = styled.section`
  padding: clamp(56px, 9vw, 120px) 0 clamp(64px, 8vw, 112px);
`;

const HeroTitle = styled(Display)`
  max-width: 26ch;
`;

const Actions = styled.div`
  margin-top: 36px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px 20px;
`;

const Split = styled.div`
  display: grid;
  grid-template-columns: 5fr 6fr;
  gap: clamp(40px, 7vw, 104px);
  align-items: ${(p) => (p.$align === "stretch" ? "stretch" : "start")};

  ${mq.tablet} {
    grid-template-columns: 1fr;
    gap: 48px;
  }
`;

const Sticky = styled.div`
  position: sticky;
  top: 120px;

  ${mq.tablet} {
    position: static;
  }
`;

const Cards = styled.div`
  margin-top: 48px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 24px;

  ${mq.tablet} {
    grid-template-columns: 1fr;
  }
`;

const Card = styled.div`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: clamp(24px, 3vw, 36px);
  border: 1px solid ${color.line};
  border-radius: 4px;
  background: ${color.paper};

  ${H3} {
    font-size: clamp(1.25rem, 1.9vw, 1.5rem);
  }
`;

const Examples = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 2px;

  li {
    padding: 16px 0;
    border-top: 1px solid rgba(255, 255, 255, 0.16);
    font-size: clamp(1rem, 1.5vw, 1.125rem);
    line-height: 1.5;
  }

  li:last-child {
    border-bottom: 1px solid rgba(255, 255, 255, 0.16);
  }
`;

const LinkRow = styled.div`
  margin-top: 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 12px 28px;
`;

const Steps = styled.ol`
  list-style: none;
  margin: 48px 0 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 32px;

  li > div {
    display: flex;
    align-items: baseline;
    gap: 12px;
    padding-top: 20px;
    border-top: 2px solid ${color.ink};
  }

  li span {
    font-variant-numeric: tabular-nums;
    font-size: 0.875rem;
    font-weight: 700;
    color: ${color.accent};
  }

  ${H3} {
    font-size: clamp(1.1rem, 1.6vw, 1.3rem);
  }

  ${Body} {
    margin-top: 10px;
  }

  ${mq.tablet} {
    grid-template-columns: repeat(2, 1fr);
  }

  ${mq.mobile} {
    grid-template-columns: 1fr;
  }
`;

const Reasons = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 24px;

  li {
    padding-left: 20px;
    border-left: 2px solid ${color.accent};
    font-size: clamp(1rem, 1.5vw, 1.125rem);
    line-height: 1.6;
  }
`;

const Faq = styled.div`
  display: grid;

  details {
    border-bottom: 1px solid ${color.line};
  }

  summary {
    cursor: pointer;
    list-style: none;
    padding: 22px 0;
    font-weight: 600;
    font-size: clamp(1rem, 1.5vw, 1.125rem);
  }

  summary::-webkit-details-marker {
    display: none;
  }

  details > div {
    padding-bottom: 24px;
    display: grid;
    gap: 14px;
    justify-items: start;
  }
`;

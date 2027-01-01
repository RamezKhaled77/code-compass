import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Binary,
  Braces,
  Check,
  Code2,
  Compass,
  GitBranch,
  Layers,
  MessagesSquare,
  Scale,
  Swords,
  Terminal,
  Trophy,
} from "lucide-react";
import Link from "next/link";

import { TracePreview } from "./TracePreview";
import styles from "./landing.module.css";

const features = [
  {
    title: "Algorithm visualizer",
    description: "Watch sorting and searching unfold, one operation at a time.",
    href: "/visualizer",
    icon: BarChart3,
    art: "bars",
  },
  {
    title: "Data structures",
    description:
      "Explore how stacks, queues, trees and other structures respond to your operations.",
    href: "/structures",
    icon: Layers,
    art: "stack",
  },
  {
    title: "Graph Lab",
    description: "Build graphs and follow traversals and pathfinding as they happen.",
    href: "/graph-lab",
    icon: GitBranch,
    art: "graph",
  },
  {
    title: "Algorithm comparison",
    description: "Compare approaches and see their complexity and performance side by side.",
    href: "/comparison",
    icon: Scale,
    art: "comparison",
  },
  {
    title: "Problem workspace",
    description: "Practice built-in problems or create your own with custom test cases.",
    href: "/problems",
    icon: Braces,
    art: "tests",
  },
  {
    title: "Trace community",
    description: "Share a trace, ask better questions, and learn from other programmers.",
    href: "/community",
    icon: MessagesSquare,
    art: "chat",
  },
];

function Brand() {
  return (
    <Link href="/" className={styles["brand"]} aria-label="Code Compass home">
      <span className={styles["brandIcon"]}>
        <Compass size={25} strokeWidth={2.3} />
      </span>
      <span className="duration-200">
        code<span className={styles["brandAccent"]}>compass</span>
        <small> COMPETITIVE PROGRAMMING</small>
      </span>
    </Link>
  );
}

function FeatureArt({ art }: { art: string }) {
  return (
    <div className={`${styles["featureArt"]} ${styles[art]}`} aria-hidden="true">
      {art === "bars" &&
        [30, 57, 43, 82, 65, 100, 88].map((height, i) => (
          <i key={i} style={{ height: `${height}%` }} />
        ))}
      {art === "stack" && (
        <>
          <span>
            top → <b>42</b>
          </span>
          <span>
            <b>18</b>
          </span>
          <span>
            <b>7</b>
          </span>
        </>
      )}
      {art === "graph" && (
        <>
          <i className={styles["edgeOne"]} />
          <i className={styles["edgeTwo"]} />
          <i className={styles["edgeThree"]} />
          <i className={styles["edgeFour"]} />
          <b>A</b>
          <b>B</b>
          <b>C</b>
          <b>D</b>
        </>
      )}
      {art === "comparison" && (
        <>
          <span>
            O(n log n)
            <i />
          </span>
          <span>
            O(n²)
            <i />
          </span>
        </>
      )}
      {art === "tests" && (
        <>
          <span>
            <Check size={13} /> Case 01 <b>AC</b>
          </span>
          <span>
            <Check size={13} /> Case 02 <b>AC</b>
          </span>
          <span>
            <Check size={13} /> Case 03 <b>AC</b>
          </span>
        </>
      )}
      {art === "chat" && (
        <>
          <span>
            <i /> Why does this loop fail?
          </span>
          <span>
            <i /> Replayed the trace — check i.
          </span>
          <span>
            <Check size={12} /> Answer accepted
          </span>
        </>
      )}
    </div>
  );
}

export function LandingPage() {
  return (
    <div className={styles["page"]}>
      <a className={styles["skip"]} href="#main">
        Skip to content
      </a>
      <header className={styles["header"]}>
        <div className={styles["navWrap"]}>
          <Brand />
          <nav className={styles["nav"]} aria-label="Main navigation">
            <a href="#features" className="duration-200">Explore</a>
            <a href="#how-it-works" className="duration-200">How it works</a>
            <Link href="/competition" className="duration-200">Compete</Link>
          </nav>
          <div className={styles["navActions"]}>
            <Link className={`${styles["signIn"]} duration-200`} href="/login">
              Sign in
            </Link>
            <Link className={styles["navCta"]} href="/judge">
              Open workbench <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </header>
      <main id="main">
        <section className={styles["hero"]}>
          <div className={styles["heroDecor"]} aria-hidden="true" />
          <div className={styles["heroContent"]}>
            <div>
              <p className={styles["eyebrow"]}>
                <span /> THE C++ LEARNING WORKSPACE
              </p>
              <h1>
                Write code.
                <br />
                See it <em>think.</em>
              </h1>
              <p className={styles["heroDescription"]}>
                Go beyond accepted or wrong answer. Judge your C++ solutions, step through real
                execution, and understand the algorithms behind every line.
              </p>
              <div className={styles["heroActions"]}>
                <Link className={styles["primaryButton"]} href="/judge">
                  Start coding <ArrowRight size={20} />
                </Link>
                <a className={styles["secondaryButton"]} href="#features">
                  Explore the tools <ArrowDown size={17} />
                </a>
              </div>
              <div className={styles["heroNotes"]}>
                <span>
                  <Terminal size={15} /> Real C++ execution
                </span>
                <span>
                  <Check size={15} /> Try without an account
                </span>
              </div>
            </div>
            <div className={styles["previewWrap"]}>
              <TracePreview />
              <p className={styles["previewCaption"]}>
                <Binary size={15} /> Try the arrows to follow a binary search step by step.
              </p>
            </div>
          </div>
        </section>
        <div className={styles["engineStrip"]}>
          <div>
            <Terminal size={20} />
            <strong>g++</strong>
            <span>Real compilation</span>
          </div>
          <div>
            <Code2 size={20} />
            <strong>GDB</strong>
            <span>Execution tracing</span>
          </div>
          <div>
            <Braces size={20} />
            <strong>Monaco</strong>
            <span>Code editor</span>
          </div>
          <div>
            <Check size={20} />
            <strong>Docker</strong>
            <span>Isolated runs</span>
          </div>
        </div>
        <section id="features" className={styles["section"]}>
          <div className={styles["sectionHeading"]}>
            <div>
              <p className={styles["sectionLabel"]}>THE TOOLKIT</p>
              <h2>
                Everything you need to
                <br className={styles["desktopBreak"]} /> get <em>unstuck.</em>
              </h2>
            </div>
            <p>
              From the first line of code to the last test case, find the right tool for the problem
              in front of you.
            </p>
          </div>
          <Link href="/judge" className={styles["judgeFeature"]}>
            <div>
              <span className={styles["featureIcon"]}>
                <Code2 size={24} />
              </span>
              <h3>Judge & visual tracer</h3>
              <p>
                Run your solution against test cases, inspect verdicts, then replay execution with
                variables, call stack and arrays. Estimate time and space complexity as you work.
              </p>
              <span className={styles["featureLink"]}>
                Open workbench <ArrowRight size={17} />
              </span>
            </div>
            <div className={styles["verdictVisual"]} aria-hidden="true">
              <div>
                <span>01</span>
                <span>Sample input</span>
                <b>AC</b>
              </div>
              <div>
                <span>02</span>
                <span>Edge case</span>
                <b className={styles["wrong"]}>WA</b>
              </div>
              <div>
                <span>03</span>
                <span>Large input</span>
                <b>AC</b>
              </div>
              <div className={styles["verdictBottom"]}>
                <Terminal size={17} /> Inspect failing execution <ArrowRight size={17} />
              </div>
            </div>
          </Link>
          <div className={styles["featureGrid"]}>
            {features.map(({ title, description, href, icon: Icon, art }) => (
              <Link href={href} className={styles["featureCard"]} key={href}>
                <div className={styles["featureCardTop"]}>
                  <span className={styles["featureIcon"]}>
                    <Icon size={22} />
                  </span>
                  <ArrowUpRight size={21} className={styles["cardArrow"]} />
                </div>
                <FeatureArt art={art} />
                <h3>{title}</h3>
                <p>{description}</p>
              </Link>
            ))}
          </div>
        </section>
        <section id="how-it-works" className={styles["workflow"]}>
          <div className={styles["section"]}>
            <p className={styles["sectionLabel"]}>THE FEEDBACK LOOP</p>
            <h2>
              Learn by doing.
              <br />
              Not by guessing.
            </h2>
            <div className={styles["workflowGrid"]}>
              {[
                {
                  icon: Code2,
                  title: "Write & run",
                  text: "Pick a problem, write C++ and submit against its test cases.",
                },
                {
                  icon: Binary,
                  title: "Trace & understand",
                  text: "Step through execution. See where values change and why a test fails.",
                },
                {
                  icon: Check,
                  title: "Refine & repeat",
                  text: "Fix the bug, compare the approach, and build intuition with practice.",
                },
              ].map(({ icon: Icon, title, text }, i) => (
                <div className={styles["workflowStep"]} key={title}>
                  <div className={styles["stepHead"]}>
                    <span>0{i + 1}</span>
                    <Icon size={26} />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
            <Link className={styles["primaryButton"]} href="/judge">
              Try the workbench <ArrowRight size={19} />
            </Link>
          </div>
        </section>
        <section className={`${styles["section"]} ${styles["competeSection"]}`}>
          <div className={styles["competeCopy"]}>
            <p className={styles["sectionLabel"]}>DAILY COMPETITION</p>
            <h2>
              Turn practice into
              <br /> <em>progress.</em>
            </h2>
            <p>
              Unlock three levels through qualification quizzes, solve daily C++ challenges, and
              climb the weekly and all-time leaderboards.
            </p>
            <Link className={styles["primaryButton"]} href="/competition">
              Enter competition <Swords size={19} />
            </Link>
            <Link className={`${styles["textLink"]} duration-200`} href="/competition/leaderboard">
              View leaderboard <ArrowUpRight size={16} />
            </Link>
            <small>An account and backend execution are required for competition.</small>
          </div>
          <div className={styles["competeVisual"]}>
            <Trophy size={68} strokeWidth={1.35} />
            <div className={styles["levels"]}>
              <span>
                LEVEL 01 <b>Easy</b>
              </span>
              <span>
                LEVEL 02 <b>Medium</b>
              </span>
              <span>
                LEVEL 03 <b>Hard</b>
              </span>
            </div>
          </div>
        </section>
        <section className={styles["finalCta"]}>
          <Compass
            className={styles["ctaCompass"]}
            size={250}
            strokeWidth={0.6}
            aria-hidden="true"
          />
          <div>
            <h2>Find your way through code.</h2>
            <p>Open a problem. Follow the execution. Make every line count.</p>
            <Link href="/judge" className={styles["ctaButton"]}>
              Open Code Compass <ArrowRight size={21} />
            </Link>
            <Link href="/register" className={styles["ctaSignUp"]}>
              Create an account <ArrowUpRight size={16} />
            </Link>
          </div>
        </section>
      </main>
      <footer className={styles["footer"]}>
        <Brand />
        <nav aria-label="Footer navigation">
          <Link href="/judge" className="duration-200">Workbench</Link>
          <Link href="/community" className="duration-200">Community</Link>
          <Link href="/competition" className="duration-200">Competition</Link>
          <a href="https://github.com/RamezKhaled77/code-compass" className="duration-200">
            GitHub <ArrowUpRight size={14} />
          </a>
        </nav>
        <span>Built for curious programmers.</span>
      </footer>
    </div>
  );
}

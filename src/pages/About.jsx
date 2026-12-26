import { IS_MAINNET } from '../config'

const STEPS = [
  ['Connect', 'Use a Solana wallet you already have, or sign in with Google or Facebook to get one.'],
  ['Get GLADTIP', 'Swap a little SOL or USDC on the Buy page, or receive a tip from someone.'],
  ['Say thanks', 'Pick an amount, add a short note and approve it in your wallet. It goes straight to them.'],
]
const QUESTIONS = [
  ['What is GLADTIP for?', 'It is a coin for saying thank you online. A like gives the person who made something nothing. A tip gives them a coin they can keep, pass on or swap.'],
  ['Does Gladtip take a cut?', 'Not from tips. The person gets the full tip. You pay Solana’s small network fee in SOL, plus a one-time account cost if they have never held GLADTIP. '
    + `Swaps are different: the GLADTIP trading pool charges 0.25%, and ${IS_MAINNET ? 'most' : 'after launch most'} of that goes to the Gladtip treasury.`],
  ['Can Gladtip touch my coins?', 'No. Your wallet approves every tip and swap, and this site never asks for your private key or recovery phrase. Never share those with anyone.'],
  ['Who can see my tips?', 'Everyone. Solana is public, so amounts, wallet addresses and notes can be read by anyone and cannot be deleted.'],
  ['What if I send a tip to the wrong address?', 'It cannot be reversed. Check the address before you approve.'],
  ['I used Google or Facebook. What should I know?', 'MetaMask’s service creates and runs that wallet. Google and Facebook give you two separate wallets, so use the same one each time. If you lose that account, you could lose the wallet.'],
  ['Is GLADTIP an investment?', 'No. It gives no ownership, profit share or votes, and nobody promises it will be worth anything. Only spend what you can afford to lose.'],
]

export const About = () => (
  <div className="mx-auto grid w-full max-w-3xl gap-4">
    <section className="grid items-center gap-4 rounded-2xl bg-(--yellow) p-6 text-[#0b0d12] sm:grid-cols-[1fr_auto] sm:p-8">
      <div>
        <h1 className="page-title sm:!text-4xl">A like is nice. A tip says it better.</h1>
        <p className="mt-3 text-lg">Gladtip lets you thank people for their posts, work and ideas with a small tip on Solana.</p>
        <div className="mt-5 flex flex-wrap gap-2">
          <a className="button bg-[#0b0d12] text-white" href="#/tip">Send a tip</a>
          <a className="button border border-[#0b0d12]" href="#/buy">Get GLADTIP</a>
        </div>
      </div>
      <img src="/icon.svg" alt="" className="hidden h-32 w-32 sm:block" />
    </section>
    {!IS_MAINNET && (
      <p className="panel"><strong>Gladtip is still a test.</strong> It runs on Devnet, Solana’s practice network. The real coin does not exist yet and nothing is for sale. If someone offers to sell you GLADTIP, it is not us.</p>
    )}
    <section className="panel">
      <h2 className="heading">How it works</h2>
      <ol className="mt-4 grid gap-5 sm:grid-cols-3">
        {STEPS.map(([title, text], i) => (
          <li key={title}>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-(--yellow) font-display font-bold text-[#0b0d12]">{i + 1}</span>
            <h3 className="mt-2 text-lg font-semibold">{title}</h3>
            <p className="muted mt-1">{text}</p>
          </li>
        ))}
      </ol>
    </section>
    <section className="panel">
      <h2 className="heading">Questions</h2>
      <div className="mt-2 divide-y divide-(--line)">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="faq">
            <summary>{question}</summary>
            <p className="muted pb-4">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  </div>
)

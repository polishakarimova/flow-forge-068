const EPS = 1e-9

const num = (value: number) =>
  value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })

const roundUp = (value: number) => Math.ceil(value - EPS)

const isPositive = (value: number) =>
  Number.isFinite(value) && value > 0

type Input = {
  amount: number
  price: number
  capacity: number
  conversion: number
}

type Result = {
  neededPayments: number
  neededRequests: number | null
  maxPayments: number
  maxRevenue: number
  deficitRub: number
  deficitPayments: number
  deficitRequests: number | null
}

function calc({ amount, price, capacity, conversion }: Input): Result | null {
  if (!isPositive(amount) || !isPositive(price)) return null

  const spots = Number.isFinite(capacity)
    ? Math.max(0, Math.floor(capacity))
    : 0
  const rate = Number.isFinite(conversion)
    ? Math.min(100, Math.max(0, conversion))
    : 0

  const neededPayments = roundUp(amount / price)
  const neededRequests =
    rate > 0 ? roundUp((neededPayments * 100) / rate) : null

  const maxPayments = spots
  const maxRevenue = maxPayments * price

  const lackRub = Math.max(0, amount - maxRevenue)
  const deficitRub =
    lackRub < 0.01 ? 0 : Math.round(lackRub * 100) / 100
  const deficitPayments = Math.max(0, neededPayments - maxPayments)
  const deficitRequests =
    rate > 0 && deficitPayments > 0
      ? roundUp((deficitPayments * 100) / rate)
      : rate > 0
        ? 0
        : null

  return {
    neededPayments,
    neededRequests,
    maxPayments,
    maxRevenue,
    deficitRub,
    deficitPayments,
    deficitRequests,
  }
}

function Row({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string
  value: string
  hint?: string
  accent?: boolean
}) {
  return (
    <div
      className={[
        'min-w-0 rounded-xl border px-3 py-2.5 sm:px-3.5',
        accent
          ? 'border-violet-200 bg-violet-50'
          : 'border-violet-100/80 bg-white',
      ].join(' ')}
    >
      <dt className="text-[11px] font-medium leading-snug tracking-wide text-slate-500">
        {label}
      </dt>
      <dd
        className={[
          'mt-0.5 break-words text-lg font-semibold leading-tight tabular-nums sm:text-xl',
          accent ? 'text-violet-700' : 'text-slate-900',
        ].join(' ')}
      >
        {value}
      </dd>
      {hint ? (
        <dd className="mt-1 break-words text-[11px] leading-snug text-slate-500">
          {hint}
        </dd>
      ) : null}
    </div>
  )
}

export function GoalPlan({ amount, price, capacity, conversion }: Input) {
  const result = calc({ amount, price, capacity, conversion })
  const rateKnown =
    result !== null &&
    Number.isFinite(conversion) &&
    conversion > 0

  return (
    <section
      aria-label="Калькулятор цели"
      className="box-border w-full min-w-0 max-w-xl rounded-2xl border border-violet-100 bg-violet-50/40 p-3.5 text-slate-900 sm:p-5"
    >
      <div className="mb-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-600">
          Сценарий цели
        </p>
        <h3 className="mt-0.5 text-base font-semibold leading-snug text-slate-900 sm:text-lg">
          Сколько нужно оплат и заявок
        </h3>
      </div>

      {result === null ? (
        <p
          role="status"
          className="rounded-xl border border-violet-100 bg-white px-3 py-2.5 text-sm leading-snug text-slate-600"
        >
          Укажите положительную цель выручки и цену в рублях — покажем
          расчёт.
        </p>
      ) : (
        <dl className="grid grid-cols-2 gap-2 sm:gap-3">
          <Row
            label="Нужно оплат"
            value={num(result.neededPayments)}
            hint={`при цене ${num(price)} ₽`}
          />
          {rateKnown ? (
            <Row
              label="Нужно заявок"
              value={num(result.neededRequests ?? 0)}
              hint={`при конверсии ${num(conversion)}%, округлено вверх`}
            />
          ) : (
            <Row
              label="Нужно заявок"
              value="Нет данных"
              hint="конверсия 0% — заявки не рассчитать"
            />
          )}
          <Row
            label="Максимум при текущих местах"
            value={`${num(result.maxRevenue)} ₽`}
            hint={`${num(result.maxPayments)} оплат по текущим местам`}
          />
          <Row
            label="Дефицит до цели"
            value={result.deficitRub > 0 ? `${num(result.deficitRub)} ₽` : '0 ₽'}
            hint={
              result.deficitPayments > 0
                ? [
                    `не хватает ${num(result.deficitPayments)} оплат`,
                    result.deficitRequests !== null
                      ? `и ${num(result.deficitRequests)} заявок`
                      : 'заявки — нет данных',
                  ].join(', ')
                : 'текущих мест хватает по сумме'
            }
            accent={result.deficitRub > 0}
          />
        </dl>
      )}

      <p className="mt-3 text-[11px] leading-snug text-slate-500">
        Это расчётный сценарий по вашим цене, местам и конверсии, а не
        обещание результата. Заявки округляются вверх.
      </p>
    </section>
  )
}

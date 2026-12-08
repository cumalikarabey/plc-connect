import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { connectToPlc, validateIp } from "./plc";

type Connection =
  | { status: "idle" }
  | { status: "connecting"; ip: string }
  | { status: "online"; ip: string }
  | { status: "error"; message: string };
type LogEntry = {
  id: number;
  time: string;
  message: string;
  kind: "success" | "error" | "info";
};

export default function App() {
  const [ip, setIp] = useState("");
  const [connection, setConnection] = useState<Connection>({ status: "idle" });
  const [cycles, setCycles] = useState(0);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const request = useRef<AbortController | null>(null);
  const logId = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const online = connection.status === "online";
  const connecting = connection.status === "connecting";

  useEffect(() => () => request.current?.abort(), []);

  useEffect(() => {
    if (!online) return;
    const timer = window.setInterval(
      () => setCycles((value) => value + 1),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [online]);

  function addLog(message: string, kind: LogEntry["kind"]) {
    const entry = {
      id: ++logId.current,
      time: new Intl.DateTimeFormat("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }).format(new Date()),
      message,
      kind,
    };
    setLogs((previous) => [entry, ...previous].slice(0, 4));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Ref kilidi, arayüz güncellenmeden gelen ikinci isteği de engeller.
    if (request.current || online) return;
    const address = ip.trim();
    setIp(address);
    const error = validateIp(address);
    if (error) {
      setConnection({ status: "error", message: error });
      input.current?.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setCycles(0);
    setConnection({ status: "connecting", ip: address });
    addLog(`${address} için bağlantı başlatıldı.`, "info");
    try {
      await connectToPlc(address, controller.signal);
      if (controller.signal.aborted) return;
      setConnection({ status: "online", ip: address });
      addLog(`PLC-01 çevrimiçi · ${address}`, "success");
    } catch (error) {
      if (controller.signal.aborted) return;
      const message =
        error instanceof Error
          ? error.message
          : "Bağlantı kurulamadı. Lütfen tekrar deneyin.";
      setConnection({ status: "error", message });
      addLog(message, "error");
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  function disconnect() {
    request.current?.abort();
    request.current = null;
    setConnection({ status: "idle" });
    setCycles(0);
    addLog(
      connecting ? "Bağlantı isteği iptal edildi." : "PLC bağlantısı kesildi.",
      "info",
    );
    input.current?.focus();
  }

  const statusLabel = online
    ? "Çevrimiçi"
    : connecting
      ? "Bağlanıyor"
      : connection.status === "error"
        ? "Bağlantı hatası"
        : "Bağlı değil";

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="./" aria-label="PLC Connect ana sayfa">
          <span>
            PLC<span className="brand-light"> Connect</span>
          </span>
        </a>
        <span className="simulation-badge">
          <span /> SİMÜLASYON MODU
        </span>
      </header>

      <main>
        <div className="page-heading">
          <div className="eyebrow">
            <span /> ENDÜSTRİYEL BAĞLANTI
          </div>
          <h1>
            PLC bağlantı paneli<span>.</span>
          </h1>
          <p>Cihazınıza bağlanın, durumunu anlık olarak izleyin.</p>
        </div>

        <div className="workspace">
          <section
            className="panel connection-panel"
            aria-labelledby="connection-title"
          >
            <div className="panel-heading">
              <div>
                <h2 id="connection-title">Bağlantı</h2>
              </div>
              <span className={`status-chip ${online ? "is-online" : ""}`}>
                <span />
                {statusLabel}
              </span>
            </div>
            <form onSubmit={handleSubmit} noValidate>
              <label htmlFor="plc-ip">PLC IP adresi</label>
              <div className="input-row">
                <div className="input-wrap">
                  <input
                    ref={input}
                    id="plc-ip"
                    name="ip"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="192.168.1.166"
                    value={ip}
                    onChange={(event) => {
                      setIp(event.target.value);
                      if (connection.status === "error")
                        setConnection({ status: "idle" });
                    }}
                    readOnly={online}
                    disabled={connecting}
                    aria-invalid={connection.status === "error"}
                    aria-describedby={`ip-help${connection.status === "error" ? " connection-status" : ""}`}
                  />
                </div>
                {online || connecting ? (
                  <button
                    className="action-button secondary"
                    type="button"
                    onClick={(event) => {
                      event.preventDefault();
                      disconnect();
                    }}
                  >
                    {connecting ? "İptal et" : "Bağlantıyı kes"}
                  </button>
                ) : (
                  <button className="action-button" type="submit">
                    Bağlan
                  </button>
                )}
              </div>
              <p className="field-help" id="ip-help">
                Bağlanmak istediğiniz cihazın IPv4 adresini girin.
              </p>
            </form>

            <div
              id="connection-status"
              role={connection.status === "error" ? "alert" : "status"}
              className={`connection-message state-${connection.status}`}
            >
              <div>
                <strong>
                  {online
                    ? "Bağlantı kuruldu. PLC çevrimiçi."
                    : connecting
                      ? `${connection.ip} adresine bağlanılıyor…`
                      : connection.status === "error"
                        ? connection.message
                        : "Bağlantı için hazır"}
                </strong>
                <p>
                  {online
                    ? `${connection.ip} · Veriler her saniye güncelleniyor.`
                    : connecting
                      ? "Cihaz yanıtı bekleniyor."
                      : connection.status === "error"
                        ? "IP adresini kontrol edip yeniden deneyin."
                        : "Bir IP adresi girin ve Bağlan düğmesine basın."}
                </p>
              </div>
            </div>

            <div className="metrics" aria-label="PLC ölçümleri">
              <div className="metric">
                <div>
                  <span>Durum</span>
                </div>
                <strong
                  className={online ? "mint-text" : "muted-value"}
                  data-testid="device-status"
                >
                  {online ? "Çevrimiçi" : "—"}
                </strong>
                <small>PLC-01</small>
              </div>
              <div className="metric">
                <div>
                  <span>Gecikme</span>
                </div>
                <strong
                  data-testid="latency"
                  className={!online ? "muted-value" : ""}
                >
                  {online ? (
                    <>
                      12 <em>ms</em>
                    </>
                  ) : (
                    "—"
                  )}
                </strong>
                <small>Simüle edilen değer</small>
              </div>
              <div className="metric">
                <div>
                  <span>Döngü sayacı</span>
                </div>
                <strong
                  data-testid="cycles"
                  className={!online ? "muted-value" : ""}
                >
                  {online ? cycles.toLocaleString("tr-TR") : "—"}
                </strong>
                <small>1 döngü / saniye</small>
              </div>
            </div>
          </section>
        </div>

        <section className="panel log-panel" aria-labelledby="log-title">
          <div className="panel-heading">
            <div>
              <h2 id="log-title">Bağlantı günlüğü</h2>
            </div>
            <span className="log-caption">SON 4 OLAY</span>
          </div>
          {logs.length === 0 ? (
            <div className="empty-log">
              <span className="log-dot" />
              <p>Henüz bir bağlantı işlemi yok.</p>
              <span>İlk bağlantınızı burada göreceksiniz.</span>
            </div>
          ) : (
            <ol className="log-list">
              {logs.map((log) => (
                <li key={log.id}>
                  <time>{log.time}</time>
                  <span className={`log-dot dot-${log.kind}`} />
                  <span>{log.message}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <footer className="footer-note">
          <span>
            Tamamen tarayıcıda çalışan bir simülasyondur. Gerçek PLC gerekmez.
          </span>
          <span>
            REACT + TYPESCRIPT <i> / </i> v1.0
          </span>
        </footer>
      </main>
    </div>
  );
}

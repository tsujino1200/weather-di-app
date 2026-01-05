const { useEffect, useMemo, useState } = React;

// 不快指数 (DI)
// DI = 0.81T + 0.01RH(0.99T - 14.3) + 46.3  (T=℃, RH=%)
function calcDI(tempC, rh) {
  if (typeof tempC !== "number" || typeof rh !== "number") return null;
  return 0.81 * tempC + 0.01 * rh * (0.99 * tempC - 14.3) + 46.3;
}

function diStatus(di) {
  if (di == null) return { label: "—", icon: "❔" };
  if (di < 55) return { label: "寒い", icon: "🥶" };
  if (di < 60) return { label: "肌寒い", icon: "🧥" };
  if (di < 65) return { label: "何も感じない", icon: "😐" };
  if (di < 70) return { label: "快適", icon: "🙂" };
  if (di < 75) return { label: "暑くない", icon: "🙂‍↕️" };
  if (di < 80) return { label: "やや暑い", icon: "😅" };
  if (di < 85) return { label: "暑くて汗が出る", icon: "🥵" };
  return { label: "暑くてたまらない", icon: "🔥" };
}

// Open-Meteo weather_code → 表示（必要最低限）
const WEATHER_MAP = [
  { codes: [0], label: "快晴", icon: "☀️" },
  { codes: [1, 2], label: "晴れ", icon: "🌤️" },
  { codes: [3], label: "くもり", icon: "☁️" },
  { codes: [45, 48], label: "霧", icon: "🌫️" },
  { codes: [51, 53, 55, 56, 57], label: "霧雨", icon: "🌦️" },
  { codes: [61, 63, 65, 66, 67, 80, 81, 82], label: "雨", icon: "🌧️" },
  { codes: [71, 73, 75, 77, 85, 86], label: "雪", icon: "❄️" },
  { codes: [95, 96, 99], label: "雷雨", icon: "⛈️" },
];

function weatherFromCode(code) {
  const hit = WEATHER_MAP.find((x) => x.codes.includes(code));
  if (!hit) return { label: `不明(${code})`, icon: "❔" };
  return { label: hit.label, icon: hit.icon };
}

function getCurrentPositionPromise(options) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("このブラウザはGeolocationに対応していません。"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

async function fetchCurrentWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: "temperature_2m,relative_humidity_2m,weather_code",
    timezone: "auto",
  });
  const url = "https://api.open-meteo.com/v1/forecast?" + params.toString();

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteoの取得に失敗: HTTP ${res.status}`);
  return res.json();
}

function App() {
  const [loading, setLoading] = useState(false);
  const [coords, setCoords] = useState(null); // {lat, lon}
  const [data, setData] = useState(null);     // Open-Meteo response
  const [error, setError] = useState(null);
  const [updatedAt, setUpdatedAt] = useState(null);

  const current = data?.current ?? null;
  const tempC = current?.temperature_2m ?? null;
  const rh = current?.relative_humidity_2m ?? null;
  const wcode = current?.weather_code ?? null;

  const weather = useMemo(
    () => (typeof wcode === "number" ? weatherFromCode(wcode) : null),
    [wcode]
  );
  const di = useMemo(
    () => (typeof tempC === "number" && typeof rh === "number" ? calcDI(tempC, rh) : null),
    [tempC, rh]
  );
  const diInfo = useMemo(() => diStatus(di), [di]);

  async function refreshByGeolocation() {
    setError(null);
    setLoading(true);
    try {
      const pos = await getCurrentPositionPromise({
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      });

      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      setCoords({ lat, lon });

      const json = await fetchCurrentWeather(lat, lon);
      setData(json);
      setUpdatedAt(new Date());
    } catch (e) {
      setError(String(e?.message ?? e));
    } finally {
      setLoading(false);
    }
  }

  // 位置情報が拒否されたとき用（動作確認）
  async function useTokyoDemo() {
    setError(null);
    setLoading(true);
    try {
      const lat = 35.681236;
      const lon = 139.767125;
      setCoords({ lat, lon });

      const json = await fetchCurrentWeather(lat, lon);
      setData(json);
      setUpdatedAt(new Date());
    } catch (e) {
      setError(String(e?.message ?? e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshByGeolocation();
  }, []);

  return (
    <div className="container">
      <h1>現在地の天気 / 不快指数</h1>

      <div className="panel">
        <div className="buttons">
          <button onClick={refreshByGeolocation} disabled={loading}>
            {loading ? "取得中..." : "現在地で更新"}
          </button>
          <button onClick={useTokyoDemo} disabled={loading}>
            デモ（東京）
          </button>
        </div>

        <div className="grid">
          <div className="item">
            <div className="label">天気</div>
            <div className="value">
              {weather ? `${weather.icon} ${weather.label}` : "—"}
              {typeof wcode === "number" ? ` (code: ${wcode})` : ""}
            </div>
          </div>

          <div className="item">
            <div className="label">気温</div>
            <div className="value">
              {typeof tempC === "number" ? `${tempC.toFixed(1)} ℃` : "—"}
            </div>
          </div>

          <div className="item">
            <div className="label">湿度</div>
            <div className="value">
              {typeof rh === "number" ? `${rh}%` : "—"}
            </div>
          </div>

          <div className="item">
            <div className="label">不快指数（DI）</div>
            <div className="value">
              {diInfo.icon} {di == null ? "—" : di.toFixed(1)}（{diInfo.label}）
            </div>
          </div>

          <div className="item">
            <div className="label">緯度 / 経度</div>
            <div className="value">
              {coords ? `${coords.lat.toFixed(6)}, ${coords.lon.toFixed(6)}` : "—"}
            </div>
          </div>

          <div className="item">
            <div className="label">更新時刻</div>
            <div className="value">
              {updatedAt ? updatedAt.toLocaleString() : "—"}
            </div>
          </div>
        </div>

        <div className="small">
          ※ 位置情報は <b>https</b> または <b>localhost</b> でのみ動作します（GitHub PagesはOK）
        </div>

        {error && (
          <div className="error">
            <b>エラー</b>
            {"\n"}
            {error}
            {"\n\n"}
            よくある原因：
            {"\n"}- 位置情報を拒否した
            {"\n"}- httpで開いている（localhost/httpsが必要）
          </div>
        )}
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);

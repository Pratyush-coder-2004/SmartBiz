import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

const data = [
  { month: "Jan", sales: 12000 },
  { month: "Feb", sales: 18000 },
  { month: "Mar", sales: 15000 },
  { month: "Apr", sales: 25000 },
  { month: "May", sales: 22000 },
  { month: "Jun", sales: 32000 },
  { month: "Jul", sales: 28000 },
  { month: "Aug", sales: 38000 },
  { month: "Sep", sales: 35000 },
  { month: "Oct", sales: 45000 },
  { month: "Nov", sales: 42000 },
  { month: "Dec", sales: 52000 }
];

function SalesChart() {
  return (
    <div className="chart-card">
      <div className="section-heading">
        <div>
          <h3>Sales Overview</h3>
          <p>Monthly business performance</p>
        </div>

        <select defaultValue="2026">
          <option value="2026">2026</option>
          <option value="2025">2025</option>
        </select>
      </div>

      <div className="chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="salesGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} />

            <XAxis dataKey="month" axisLine={false} tickLine={false} />

            <YAxis
              axisLine={false}
              tickLine={false}
              tickFormatter={(value) => `₹${value / 1000}k`}
            />

            <Tooltip formatter={(value) => `₹${value.toLocaleString("en-IN")}`} />

            <Area
              type="monotone"
              dataKey="sales"
              stroke="#2563eb"
              strokeWidth={3}
              fill="url(#salesGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default SalesChart;
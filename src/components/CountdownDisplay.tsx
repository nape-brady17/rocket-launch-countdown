const labels = ['Days', 'Hours', 'Mins', 'Secs'];

function CountdownDisplay({ countdown }: { countdown: [number, number, number, number] }) {
  return (
    <div className="countdownContainer">
      <span className="countdownPrefix">T&minus;</span>
      {countdown.map((value, i) => (
        <div className="countdownBlock" key={labels[i]}>
          <div className="countdownValue">
            {value.toString().padStart(2, '0')}
          </div>
          <div className="countdownLabel">{labels[i]}</div>
        </div>
      ))}
    </div>
  );
}

export default CountdownDisplay;

import './UnLoopLoader.css'

function UnLoopLoader() {
  return (
    <div className="unloop-loader" role="status" aria-label="Loading">
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <g className="unloop-loader-loop">
          <path
            className="unloop-loader-loop-tail"
            pathLength="100"
            d="M42 24a18 18 0 1 1-18-18c5.04 0 9.86 2.08 13.32 5.76L42 16"
          />
          <polyline
            className="unloop-loader-loop-head"
            points="32 6 42 16 32 26"
          />
        </g>
        <g className="unloop-loader-forward">
          <path d="M17 39 39 17M26 17h13v13" />
        </g>
      </svg>
    </div>
  )
}

export default UnLoopLoader

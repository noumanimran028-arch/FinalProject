import { memo } from "react";
import "./Spinner.css";

function Spinner({ text = "Loading..." }) {
    return (
        <div
            className="nx-spinner-wrap"
            role="status"
            aria-live="polite"
            aria-busy="true"
        >
            <div className="nx-spinner" aria-hidden="true" />
            {text && <span className="nx-spinner-text">{text}</span>}
        </div>
    );
}

export default memo(Spinner);

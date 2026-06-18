import { useState } from 'react';

/**
 * TimetableTimeSelect Component
 * Custom select dropdown with improved styling and click handling
 * for use in the TimetableUploader timetable grid
 */
const TimetableTimeSelect = ({ 
  value, 
  onChange, 
  options, 
  placeholder = 'Select time',
  disabled = false 
}) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleSelect = (selectedValue) => {
    onChange({ target: { value: selectedValue } });
    setIsOpen(false);
  };

  return (
    <div className="time-select-wrapper">
      <button
        type="button"
        className="time-select-button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="time-select-value">
          {value || placeholder}
        </span>
        <svg
          className={`time-select-icon ${isOpen ? 'open' : ''}`}
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M4 6L8 10L12 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="time-select-menu" role="listbox">
          <div className="time-select-menu-inner">
            <button
              type="button"
              key="placeholder"
              className="time-select-option"
              onClick={() => handleSelect('')}
              role="option"
              aria-selected={value === ''}
            >
              {placeholder}
            </button>
            {options.map(option => (
              <button
                type="button"
                key={option}
                className={`time-select-option ${value === option ? 'selected' : ''}`}
                onClick={() => handleSelect(option)}
                role="option"
                aria-selected={value === option}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TimetableTimeSelect;

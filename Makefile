# ============================================================
# FairScan — Makefile
# ============================================================
# Usage:
#   make install   — create venv and install all dependencies
#   make test      — run the full test suite with coverage
#   make lint      — run ruff linter + mypy type checker
#   make build     — build wheel and sdist via hatch
#   make clean     — remove generated artefacts
# ============================================================

PYTHON      ?= python
VENV        := .venv
VENV_BIN    := $(VENV)/bin
PIP         := $(VENV_BIN)/pip
PYTEST      := $(VENV_BIN)/pytest
RUFF        := $(VENV_BIN)/ruff
MYPY        := $(VENV_BIN)/mypy
HATCH       := $(VENV_BIN)/hatch

.DEFAULT_GOAL := help

# ── Colours ────────────────────────────────────────────────
RESET  := \033[0m
BOLD   := \033[1m
GREEN  := \033[32m
YELLOW := \033[33m

# ── Helpers ────────────────────────────────────────────────
define log
	@printf "$(BOLD)$(GREEN)==> $(1)$(RESET)\n"
endef

# ============================================================
.PHONY: help
help:          ## Show this help message
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  $(YELLOW)%-14s$(RESET) %s\n", $$1, $$2}'

# ============================================================
.PHONY: install
install: $(VENV)/pyvenv.cfg  ## Create venv and install all dependencies (incl. dev extras)

$(VENV)/pyvenv.cfg:
	$(call log,Creating virtual environment)
	$(PYTHON) -m venv $(VENV)
	$(call log,Upgrading pip / setuptools / wheel)
	$(PIP) install --upgrade pip setuptools wheel
	$(call log,Installing fairscan in editable mode with dev extras)
	$(PIP) install -e ".[dev]"
	$(call log,Installation complete ✓)

# ============================================================
.PHONY: test
test: install  ## Run full pytest suite with coverage report
	$(call log,Running tests)
	$(PYTEST) -v tests/

# ============================================================
.PHONY: lint
lint: install  ## Run ruff (linter + formatter check) and mypy
	$(call log,Running ruff linter)
	$(RUFF) check fairscan/ tests/
	$(call log,Running ruff format check)
	$(RUFF) format --check fairscan/ tests/
	$(call log,Running mypy type checker)
	$(MYPY) fairscan/

# ============================================================
.PHONY: format
format: install  ## Auto-format code with ruff
	$(call log,Formatting with ruff)
	$(RUFF) format fairscan/ tests/
	$(RUFF) check --fix fairscan/ tests/

# ============================================================
.PHONY: build
build: install  ## Build wheel and sdist via hatch
	$(call log,Building distribution packages)
	$(HATCH) build
	$(call log,Build artefacts in dist/)

# ============================================================
.PHONY: clean
clean:  ## Remove generated artefacts (build, cache, reports)
	$(call log,Cleaning generated artefacts)
	rm -rf dist/ build/ *.egg-info/ .eggs/
	rm -rf htmlcov/ .coverage .coverage.* coverage.xml
	rm -rf .pytest_cache/ .mypy_cache/ .ruff_cache/
	rm -rf reports/
	find . -type d -name __pycache__ -exec rm -rf {} +
	find . -type f -name "*.pyc" -delete
	$(call log,Clean complete ✓)

# ============================================================
.PHONY: dev-up
dev-up:  ## Start Redis broker (requires Docker)
	docker run -d --name fairscan-redis -p 6379:6379 redis:7-alpine

.PHONY: dev-down
dev-down:  ## Stop and remove the Redis container
	docker stop fairscan-redis && docker rm fairscan-redis

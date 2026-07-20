package com.dxc.banking.loans;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class LoanCalculatorTest {

    @Test
    void computesMonthlyPaymentWithInterest() {
        BigDecimal payment = LoanCalculator.monthlyPayment(
                new BigDecimal("10000"), new BigDecimal("6"), 12);

        assertThat(payment).isEqualByComparingTo("860.66");
    }

    @Test
    void computesMonthlyPaymentWithZeroInterest() {
        BigDecimal payment = LoanCalculator.monthlyPayment(
                new BigDecimal("1200"), BigDecimal.ZERO, 12);

        assertThat(payment).isEqualByComparingTo("100.00");
    }
}

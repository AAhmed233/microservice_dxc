package com.dxc.banking.cards;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CardRepository extends JpaRepository<Card, Long> {
    List<Card> findAllByOrderByIdDesc();
    List<Card> findAllByAccountIdOrderByIdDesc(Long accountId);
    List<Card> findAllByAccountIdInOrderByIdDesc(List<Long> accountIds);
}
